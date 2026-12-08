const amqp = require('amqplib');
const socketService = require('../src/services/socketService');
const trustScoreService = require('../src/services/trustScoreService');
const emailService = require('../src/services/emailService');
const auditLogger = require('../src/middleware/auditLogger');
const { registerEventConsumers, resetConsumersForTest } = require('../src/services/eventConsumers');
const {
    EXCHANGE_NAME,
    initEventBus,
    publishEvent,
    subscribeEvent,
    getEventBusStatus,
    closeEventBus,
    topicPatternToRegex
} = require('../src/services/eventBusService');

const flushAsync = () => new Promise((resolve) => setTimeout(resolve, 25));

describe('RabbitMQ Event Bus & Domain Consumers', () => {
    afterEach(async () => {
        await closeEventBus();
        jest.restoreAllMocks();
    });

    describe('1. AMQP Topic Pattern Matching', () => {
        it('should match single-level (*) and multi-level (#) wildcards accurately', () => {
            const singleLevel = topicPatternToRegex('order.*');
            expect(singleLevel.test('order.created')).toBe(true);
            expect(singleLevel.test('order.cancelled')).toBe(true);
            expect(singleLevel.test('order.item.created')).toBe(false);
            expect(singleLevel.test('order')).toBe(false);

            const multiLevelSuffix = topicPatternToRegex('order.#');
            expect(multiLevelSuffix.test('order')).toBe(true);
            expect(multiLevelSuffix.test('order.created')).toBe(true);
            expect(multiLevelSuffix.test('order.item.created')).toBe(true);

            const multiLevelPrefix = topicPatternToRegex('#.created');
            expect(multiLevelPrefix.test('created')).toBe(true);
            expect(multiLevelPrefix.test('order.created')).toBe(true);
            expect(multiLevelPrefix.test('a.b.created')).toBe(true);
            expect(multiLevelPrefix.test('order.updated')).toBe(false);

            const middleHash = topicPatternToRegex('a.#.b');
            expect(middleHash.test('a.b')).toBe(true);
            expect(middleHash.test('a.x.b')).toBe(true);
            expect(middleHash.test('a.x.y.b')).toBe(true);
            expect(middleHash.test('axb')).toBe(false);

            const catchAll = topicPatternToRegex('#');
            expect(catchAll.test('anything.at.all')).toBe(true);
        });
    });

    describe('2. Memory Fallback Mode when RabbitMQ is Unreachable', () => {
        it('should fall back gracefully and deliver topic-matched events', async () => {
            const origUrl = process.env.RABBITMQ_URL;
            process.env.RABBITMQ_URL = 'amqp://127.0.0.1:59999';

            const connected = await initEventBus();
            expect(connected).toBe(false);
            expect(getEventBusStatus().mode).toBe('memory');

            const received = [];
            await subscribeEvent('test.order.queue', ['order.*', 'grievance.created'], async (payload, meta) => {
                received.push({ routingKey: meta.routingKey, payload });
            });

            const pubResult = await publishEvent('order.created', { id: 'ord_1' });
            expect(pubResult.broker).toBe('memory');
            await publishEvent('grievance.created', { id: 'grv_1' });
            await publishEvent('user.registered', { id: 'usr_1' }); // Should not match

            await flushAsync();

            expect(received).toHaveLength(2);
            expect(received[0]).toEqual({ routingKey: 'order.created', payload: { id: 'ord_1' } });
            expect(received[1]).toEqual({ routingKey: 'grievance.created', payload: { id: 'grv_1' } });

            if (origUrl === undefined) {
                delete process.env.RABBITMQ_URL;
            } else {
                process.env.RABBITMQ_URL = origUrl;
            }
        });
    });

    describe('3. RabbitMQ Channel Publish, Consume, Ack & Nack', () => {
        it('should assert durable exchange/queue, publish persistent messages, and ack/nack on consume', async () => {
            let consumeCallback = null;

            const mockChannel = {
                prefetch: jest.fn().mockResolvedValue(),
                assertExchange: jest.fn().mockResolvedValue(),
                assertQueue: jest.fn().mockResolvedValue({ queue: 'test.rabbit.queue' }),
                bindQueue: jest.fn().mockResolvedValue(),
                consume: jest.fn().mockImplementation(async (_queue, cb) => {
                    consumeCallback = cb;
                }),
                publish: jest.fn().mockReturnValue(true),
                ack: jest.fn(),
                nack: jest.fn(),
                close: jest.fn().mockResolvedValue()
            };
            const mockConnection = {
                on: jest.fn(),
                createChannel: jest.fn().mockResolvedValue(mockChannel),
                close: jest.fn().mockResolvedValue()
            };

            jest.spyOn(amqp, 'connect').mockResolvedValue(mockConnection);

            const connected = await initEventBus();
            expect(connected).toBe(true);
            expect(getEventBusStatus().mode).toBe('rabbitmq');
            expect(mockChannel.assertExchange).toHaveBeenCalledWith(EXCHANGE_NAME, 'topic', { durable: true });

            const handled = [];
            await subscribeEvent('test.rabbit.queue', ['order.created', 'order.cancelled'], async (payload, meta) => {
                if (payload.shouldFail) {
                    throw new Error('Simulated handler failure');
                }
                handled.push({ routingKey: meta.routingKey, payload });
            });

            expect(mockChannel.assertQueue).toHaveBeenCalledWith('test.rabbit.queue', { durable: true });
            expect(mockChannel.bindQueue).toHaveBeenCalledWith('test.rabbit.queue', EXCHANGE_NAME, 'order.created');
            expect(mockChannel.bindQueue).toHaveBeenCalledWith('test.rabbit.queue', EXCHANGE_NAME, 'order.cancelled');

            const pubResult = await publishEvent('order.created', { orderId: '123' });
            expect(pubResult.broker).toBe('rabbitmq');
            expect(mockChannel.publish).toHaveBeenCalledWith(
                EXCHANGE_NAME,
                'order.created',
                expect.any(Buffer),
                expect.objectContaining({ persistent: true, contentType: 'application/json' })
            );

            // Simulate valid broker delivery -> ack
            const validMsg = {
                fields: { routingKey: 'order.created' },
                content: Buffer.from(JSON.stringify({ event: 'order.created', data: { orderId: '123' } }))
            };
            await consumeCallback(validMsg);
            expect(handled).toEqual([{ routingKey: 'order.created', payload: { orderId: '123' } }]);
            expect(mockChannel.ack).toHaveBeenCalledWith(validMsg);

            // Simulate handler failure -> nack without requeue
            const badMsg = {
                fields: { routingKey: 'order.created' },
                content: Buffer.from(JSON.stringify({ event: 'order.created', data: { shouldFail: true } }))
            };
            await consumeCallback(badMsg);
            expect(mockChannel.nack).toHaveBeenCalledWith(badMsg, false, false);
        });
    });

    describe('4. Domain Event Consumers Fan-Out', () => {
        it('should route domain events to Socket.IO, Trust Score, Email, and Audit workers', async () => {
            jest.spyOn(socketService, 'emitToSupplier').mockImplementation(() => {});
            jest.spyOn(socketService, 'emitToVendor').mockImplementation(() => {});
            jest.spyOn(socketService, 'emitToAdmin').mockImplementation(() => {});
            jest.spyOn(trustScoreService, 'updateSupplierTrustScore').mockResolvedValue({ trustScore: 95 });
            jest.spyOn(emailService, 'sendWelcomeEmail').mockResolvedValue();
            jest.spyOn(emailService, 'sendOrderStatusEmail').mockResolvedValue();
            jest.spyOn(auditLogger, 'logAuditEvent').mockResolvedValue();

            resetConsumersForTest();
            await registerEventConsumers();

            await publishEvent('user.registered', {
                fullName: 'Asha Vendor',
                email: 'asha@example.com',
                phone: '9998887776',
                role: 'vendor'
            });

            await publishEvent('order.created', {
                order: {
                    _id: 'ord_101',
                    vendorPhone: '9998887776',
                    supplierPhone: '9111222333',
                    subtotal: 450,
                    paymentMethod: 'COD'
                }
            });

            await publishEvent('order.status_updated', {
                orderId: 'ord_101',
                supplierPhone: '9111222333',
                supplierName: 'Fresh Farms',
                vendorPhone: '9998887776',
                vendorEmail: 'asha@example.com',
                status: 'delivered',
                previousStatus: 'packed'
            });

            await publishEvent('grievance.created', {
                grievance: { supplierShop: 'Fresh Farms', issueType: 'Quality', postedBy: '9998887776', postedRole: 'vendor' },
                supplierPhone: '9111222333'
            });

            await flushAsync();

            expect(emailService.sendWelcomeEmail).toHaveBeenCalledWith({
                to: 'asha@example.com',
                fullName: 'Asha Vendor',
                role: 'vendor'
            });
            expect(socketService.emitToSupplier).toHaveBeenCalledWith('9111222333', 'order:new', expect.objectContaining({ _id: 'ord_101' }));
            expect(socketService.emitToAdmin).toHaveBeenCalledWith('order:new', expect.objectContaining({ _id: 'ord_101' }));
            expect(socketService.emitToVendor).toHaveBeenCalledWith('9998887776', 'order:status_change', {
                orderId: 'ord_101',
                status: 'delivered',
                previousStatus: 'packed'
            });
            expect(emailService.sendOrderStatusEmail).toHaveBeenCalledWith({
                to: 'asha@example.com',
                orderId: 'ord_101',
                status: 'delivered',
                supplierName: 'Fresh Farms'
            });
            expect(trustScoreService.updateSupplierTrustScore).toHaveBeenCalledTimes(2);
            expect(socketService.emitToSupplier).toHaveBeenCalledWith('9111222333', 'grievance:new', expect.any(Object));
            expect(auditLogger.logAuditEvent).toHaveBeenCalledTimes(4);
        });
    });
});
