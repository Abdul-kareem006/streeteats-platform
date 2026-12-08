const amqp = require('amqplib');
const EventEmitter = require('events');

const EXCHANGE_NAME = 'streeteats_events';
const RECONNECT_DELAY_MS = 5000;

let channel = null;
let connection = null;
let reconnectTimer = null;
let isShuttingDown = false;

const memoryBus = new EventEmitter();
memoryBus.setMaxListeners(50);

// Tracks active subscriptions so they can be re-bound on RabbitMQ reconnect
const registeredSubscriptions = [];

function getRabbitMqUrl() {
    return process.env.RABBITMQ_URL || 'amqp://localhost:5672';
}

/**
 * Converts an AMQP topic routing pattern (* = one word, # = zero or more words)
 * into a RegExp so the in-memory fallback matches the same routing semantics.
 */
function topicPatternToRegex(pattern) {
    if (pattern === '#') return /^.*$/;

    const parts = pattern.split('.');
    let regexStr = '^';

    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const isFirst = i === 0;
        const isLast = i === parts.length - 1;

        if (part === '#') {
            regexStr += isFirst ? '(?:.*\\.)?' : '(?:\\..*)?';
        } else {
            const token = part === '*'
                ? '[^.]+'
                : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const needLeadingDot = !isFirst && !(i === 1 && parts[0] === '#');
            regexStr += (needLeadingDot ? '\\.' : '') + token;
        }
    }

    regexStr += '$';
    return new RegExp(regexStr);
}

function scheduleReconnect() {
    if (isShuttingDown || reconnectTimer) return;
    reconnectTimer = setTimeout(async () => {
        reconnectTimer = null;
        if (isShuttingDown) return;
        const connected = await initEventBus({ autoReconnect: true });
        if (connected) {
            for (const sub of registeredSubscriptions) {
                await bindRabbitSubscription(sub.queueName, sub.routingKeyPattern, sub.handler);
            }
        }
    }, RECONNECT_DELAY_MS);
    if (typeof reconnectTimer.unref === 'function') {
        reconnectTimer.unref();
    }
}

async function initEventBus({ autoReconnect = false } = {}) {
    isShuttingDown = false;
    if (channel) return true;

    const url = getRabbitMqUrl();
    try {
        connection = await amqp.connect(url);

        connection.on('error', (err) => {
            console.error('⚠️ RabbitMQ connection error:', err.message);
        });

        connection.on('close', () => {
            channel = null;
            connection = null;
            if (!isShuttingDown) {
                console.warn('⚠️ RabbitMQ connection closed. Falling back to Memory Bus and scheduling reconnect...');
                scheduleReconnect();
            }
        });

        channel = await connection.createChannel();
        await channel.prefetch(10);
        await channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
        console.log('🐇 RabbitMQ Event Bus Connected and Exchange Asserted.');
        return true;
    } catch (err) {
        console.warn(`⚠️ RabbitMQ unavailable (${err.message}). Operating with async Event-Bus Memory Fallback.`);
        channel = null;
        connection = null;
        if (autoReconnect && !isShuttingDown) {
            scheduleReconnect();
        }
        return false;
    }
}

async function bindRabbitSubscription(queueName, routingKeyPatterns, handler) {
    if (!channel) return false;
    const patterns = Array.isArray(routingKeyPatterns) ? routingKeyPatterns : [routingKeyPatterns];
    try {
        const q = await channel.assertQueue(queueName, { durable: true });
        for (const pattern of patterns) {
            await channel.bindQueue(q.queue, EXCHANGE_NAME, pattern);
        }
        await channel.consume(q.queue, async (msg) => {
            if (msg === null) return;
            try {
                const content = JSON.parse(msg.content.toString());
                await handler(content, {
                    routingKey: msg.fields.routingKey,
                    queueName
                });
                if (channel) {
                    channel.ack(msg);
                }
            } catch (err) {
                console.error(`⚠️ Event handler failed for [${queueName} -> ${msg.fields.routingKey}]:`, err.message);
                if (channel) {
                    channel.nack(msg, false, false);
                }
            }
        });
        console.log(`📥 [RabbitMQ] Subscribed queue "${queueName}" to pattern(s): ${patterns.join(', ')}`);
        return true;
    } catch (err) {
        console.error('⚠️ RabbitMQ subscribe error:', err.message);
        return false;
    }
}

/**
 * Publishes an event to RabbitMQ topic exchange (or memory fallback)
 */
async function publishEvent(routingKey, payload) {
    const eventEnvelope = {
        event: routingKey,
        timestamp: new Date().toISOString(),
        data: payload
    };
    const messageBuffer = Buffer.from(JSON.stringify(eventEnvelope));

    if (channel) {
        try {
            channel.publish(EXCHANGE_NAME, routingKey, messageBuffer, {
                persistent: true,
                contentType: 'application/json'
            });
            console.log(`📡 [RabbitMQ] Published event: ${routingKey}`);
            return { broker: 'rabbitmq', routingKey };
        } catch (err) {
            console.error('⚠️ RabbitMQ publish error:', err.message);
        }
    }

    // Fallback: Memory Event Bus (supports topic wildcards)
    setImmediate(() => {
        memoryBus.emit('event', eventEnvelope);
    });
    return { broker: 'memory', routingKey };
}

/**
 * Subscribes to events on one or more routing key patterns.
 * Note: handler receives the unpacked `payload` (eventEnvelope.data) and metadata `{ routingKey, queueName }`.
 */
async function subscribeEvent(queueName, routingKeyPatterns, handler) {
    const patterns = Array.isArray(routingKeyPatterns) ? routingKeyPatterns : [routingKeyPatterns];
    const wrappedHandler = async (envelope, meta) => {
        const data = envelope && Object.prototype.hasOwnProperty.call(envelope, 'data')
            ? envelope.data
            : envelope;
        await handler(data, meta);
    };

    const existing = registeredSubscriptions.find((s) => s.queueName === queueName);
    if (!existing) {
        registeredSubscriptions.push({
            queueName,
            routingKeyPattern: patterns,
            handler: wrappedHandler
        });
    }

    // Register Memory Fallback listener (active whenever RabbitMQ channel is unavailable)
    const patternRegexes = patterns.map((p) => topicPatternToRegex(p));
    const memoryListener = async (envelope) => {
        if (channel) return; // Avoid duplicate execution when RabbitMQ is handling delivery
        if (!patternRegexes.some((rx) => rx.test(envelope.event))) return;
        try {
            await wrappedHandler(envelope, { routingKey: envelope.event, queueName, broker: 'memory' });
        } catch (err) {
            console.error(`⚠️ Memory Bus handler error [${queueName} -> ${envelope.event}]:`, err.message);
        }
    };
    memoryBus.on('event', memoryListener);

    if (channel) {
        await bindRabbitSubscription(queueName, patterns, wrappedHandler);
    } else {
        console.log(`📥 [MemoryBus] Subscribed queue "${queueName}" to pattern(s): ${patterns.join(', ')}`);
    }
}

function getEventBusStatus() {
    return {
        mode: channel ? 'rabbitmq' : 'memory',
        exchange: EXCHANGE_NAME,
        connected: Boolean(channel),
        subscriptions: registeredSubscriptions.map(({ queueName, routingKeyPattern }) => ({
            queueName,
            routingKeyPattern
        }))
    };
}

async function closeEventBus() {
    isShuttingDown = true;
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    registeredSubscriptions.length = 0;
    memoryBus.removeAllListeners('event');

    try {
        if (channel) {
            await channel.close();
        }
    } catch (e) {
        // Ignore close errors
    }
    try {
        if (connection) {
            await connection.close();
        }
    } catch (e) {
        // Ignore close errors
    }
    channel = null;
    connection = null;
}

module.exports = {
    EXCHANGE_NAME,
    initEventBus,
    publishEvent,
    subscribeEvent,
    getEventBusStatus,
    closeEventBus,
    topicPatternToRegex
};
