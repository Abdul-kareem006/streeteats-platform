const amqp = require('amqplib');
const EventEmitter = require('events');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672';
const EXCHANGE_NAME = 'streeteats_events';

let channel = null;
let connection = null;
const memoryBus = new EventEmitter();

async function initEventBus() {
    try {
        connection = await amqp.connect(RABBITMQ_URL);
        channel = await connection.createChannel();
        await channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
        console.log('🐇 RabbitMQ Event Bus Connected and Exchange Asserted.');
    } catch (err) {
        console.warn('⚠️ RabbitMQ unavailable locally. Operating with async Event-Bus Memory Fallback.');
        channel = null;
    }
}

/**
 * Publishes an event to RabbitMQ topic exchange (or memory fallback)
 */
async function publishEvent(routingKey, payload) {
    const messageBuffer = Buffer.from(JSON.stringify(payload));
    if (channel) {
        try {
            channel.publish(EXCHANGE_NAME, routingKey, messageBuffer, { persistent: true });
            console.log(`📡 [RabbitMQ] Published event: ${routingKey}`);
            return;
        } catch (err) {
            console.error('⚠️ RabbitMQ publish error:', err.message);
        }
    }

    // Fallback: Memory Event Bus
    setImmediate(() => {
        memoryBus.emit(routingKey, payload);
    });
}

/**
 * Subscribes to events on a specific routing pattern
 */
async function subscribeEvent(queueName, routingKeyPattern, handler) {
    if (channel) {
        try {
            const q = await channel.assertQueue(queueName, { durable: true });
            await channel.bindQueue(q.queue, EXCHANGE_NAME, routingKeyPattern);
            channel.consume(q.queue, async (msg) => {
                if (msg !== null) {
                    try {
                        const content = JSON.parse(msg.content.toString());
                        await handler(content);
                        channel.ack(msg);
                    } catch (err) {
                        console.error(`⚠️ Event handler failed for ${routingKeyPattern}:`, err.message);
                        channel.nack(msg, false, false);
                    }
                }
            });
            console.log(`📥 [RabbitMQ] Subscribed queue "${queueName}" to pattern "${routingKeyPattern}"`);
            return;
        } catch (err) {
            console.error('⚠️ RabbitMQ subscribe error:', err.message);
        }
    }

    // Memory Fallback Subscription
    memoryBus.on(routingKeyPattern, async (payload) => {
        try {
            await handler(payload);
        } catch (err) {
            console.error(`⚠️ Memory Bus handler error:`, err.message);
        }
    });
}

module.exports = {
    initEventBus,
    publishEvent,
    subscribeEvent
};
