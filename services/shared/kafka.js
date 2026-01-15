// Shared Kafka Producer/Consumer
// Event-Driven Architecture - Task 4

import { Kafka, logLevel } from 'kafkajs';

const KAFKA_BROKERS = process.env.KAFKA_BROKERS || 'kafka:9092';
const SERVICE_NAME = process.env.SERVICE_NAME || 'unknown-service';

// Kafka client instance
const kafka = new Kafka({
    clientId: SERVICE_NAME,
    brokers: KAFKA_BROKERS.split(','),
    logLevel: logLevel.INFO,
    retry: {
        initialRetryTime: 300,
        retries: 10,
        maxRetryTime: 30000,
        multiplier: 2,
    },
});

// Producer instance (singleton)
let producer = null;

/**
 * Khởi tạo Kafka Producer
 */
export const initProducer = async () => {
    if (producer) return producer;

    producer = kafka.producer({
        allowAutoTopicCreation: true,
        transactionTimeout: 30000,
    });

    await producer.connect();
    console.log(`[Kafka Producer] Connected - Service: ${SERVICE_NAME}`);

    return producer;
};

export const publishEvent = async (topic, event, key = null) => {
    try {
        if (!producer) {
            await initProducer();
        }

        const message = {
            topic,
            messages: [
                {
                    key: key || event.id || Date.now().toString(),
                    value: JSON.stringify({
                        ...event,
                        timestamp: new Date().toISOString(),
                        service: SERVICE_NAME,
                    }),
                    headers: {
                        'content-type': 'application/json',
                        'source-service': SERVICE_NAME,
                    },
                },
            ],
        };

        await producer.send(message);
        console.log(`[Kafka] Event published to topic: ${topic}`, { eventType: event.type });

        return true;
    } catch (error) {
        console.error(`[Kafka] Failed to publish event to ${topic}:`, error.message);
        throw error;
    }
};

export const createConsumer = (groupId) => {
    const consumer = kafka.consumer({
        groupId: `${SERVICE_NAME}-${groupId}`,
        sessionTimeout: 30000,
        heartbeatInterval: 3000,
    });

    return consumer;
};

/**
 * Subscribe và xử lý events từ Kafka topics
 * @param {object} consumer - Kafka consumer instance
 * @param {Array<string>} topics - Danh sách topics cần subscribe
 * @param {Function} messageHandler - Handler function để xử lý message
 */
export const subscribeToTopics = async (consumer, topics, messageHandler) => {
    try {
        await consumer.connect();
        console.log(`[Kafka Consumer] Connected - Service: ${SERVICE_NAME}`);

        // Subscribe multiple topics
        for (const topic of topics) {
            await consumer.subscribe({ topic, fromBeginning: false });
            console.log(`[Kafka] Subscribed to topic: ${topic}`);
        }

        // Start consuming messages
        await consumer.run({
            eachMessage: async ({ topic, partition, message }) => {
                try {
                    const event = JSON.parse(message.value.toString());
                    const headers = {};
                    
                    // Parse headers
                    if (message.headers) {
                        Object.keys(message.headers).forEach(key => {
                            headers[key] = message.headers[key].toString();
                        });
                    }

                    console.log(`[Kafka] Received event from topic: ${topic}`, {
                        eventType: event.type,
                        partition,
                        offset: message.offset,
                    });

                    // Call message handler
                    await messageHandler(topic, event, headers);

                } catch (error) {
                    console.error(`[Kafka] Error processing message from ${topic}:`, error.message);
                    // Don't throw - let consumer continue
                }
            },
        });

        return consumer;
    } catch (error) {
        console.error('[Kafka Consumer] Failed to subscribe:', error.message);
        throw error;
    }
};

/**
 * Graceful shutdown cho Producer và Consumer
 */
export const disconnectKafka = async (consumer = null) => {
    try {
        if (consumer) {
            await consumer.disconnect();
            console.log('[Kafka Consumer] Disconnected');
        }

        if (producer) {
            await producer.disconnect();
            console.log('[Kafka Producer] Disconnected');
        }
    } catch (error) {
        console.error('[Kafka] Error during disconnect:', error.message);
    }
};

/**
 * Event Topics - Centralized topic names
 */
export const TOPICS = {
    // Order events
    ORDER_CREATED: 'order.created',
    ORDER_COMPLETED: 'order.completed',
    ORDER_CANCELLED: 'order.cancelled',

    // Payment events
    PAYMENT_INITIATED: 'payment.initiated',
    PAYMENT_COMPLETED: 'payment.completed',
    PAYMENT_FAILED: 'payment.failed',

    // Product events
    PRODUCT_CREATED: 'product.created',
    PRODUCT_UPDATED: 'product.updated',
    PRODUCT_DELETED: 'product.deleted',
    PRODUCT_STOCK_UPDATED: 'product.stock.updated',

    // Coupon events
    COUPON_CREATED: 'coupon.created',
    COUPON_USED: 'coupon.used',

    // Email/Notification events
    EMAIL_SEND: 'email.send',
    NOTIFICATION_SEND: 'notification.send',

    // Analytics events
    ANALYTICS_TRACK: 'analytics.track',
};

export default {
    initProducer,
    publishEvent,
    createConsumer,
    subscribeToTopics,
    disconnectKafka,
    TOPICS,
};
