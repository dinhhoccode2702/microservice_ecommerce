import express from 'express';
import dotenv from 'dotenv';
import Redis from 'ioredis';
import { createConsumer, subscribeToTopics, disconnectKafka, TOPICS } from '../../shared/kafka.js';
import { calculateRetryDelay, isRetryableError, formatDelay, getRetryStats } from './utils/retryStrategy.js';
import dlqRoutes from './routes/dlq.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3009;

// Connect to Redis for job queue
const redis = new Redis({
    host: process.env.REDIS_HOST || 'redis',
    port: process.env.REDIS_PORT || 6379,
});
redis.on('connect', () => console.log('Redis connected'));
redis.on('error', (err) => console.error('Redis error:', err));

// Store redis in app.locals for routes
app.locals.redis = redis;

// Job Queue Keys
const QUEUE_KEY = 'worker:jobs';
const PROCESSING_KEY = 'worker:processing';
const FAILED_KEY = 'worker:failed';
const DLQ_KEY = 'worker:dead-letter-queue'; // Dead Letter Queue

// Retry Configuration
const RETRY_CONFIG = {
    maxAttempts: 5,              // Max retry attempts (tăng từ 3 → 5)
    initialDelay: 1000,          // 1 second
    maxDelay: 300000,            // 5 minutes max
    backoffMultiplier: 2,        // Exponential: 1s, 2s, 4s, 8s, 16s
    jitterFactor: 0.1            // Add random jitter ±10%
};

// Middlewares
app.use(express.json());

// Routes
app.use('/internal/dlq', dlqRoutes);

// Health check
app.get('/health', async (req, res) => {
    let redisStatus = 'disconnected';
    try {
        await redis.ping();
        redisStatus = 'connected';
    } catch (e) {
        redisStatus = 'error';
    }

    res.status(redisStatus === 'connected' ? 200 : 503).json({
        status: redisStatus === 'connected' ? 'healthy' : 'unhealthy',
        service: 'worker-service',
        dependencies: { redis: redisStatus, kafka: 'subscribed' },
        timestamp: new Date().toISOString(),
    });
});

// ============== JOB QUEUE API ==============

// Add job to queue (called by other services)
app.post('/internal/jobs/add', async (req, res) => {
    try {
        const { type, payload, priority = 0 } = req.body;

        const job = {
            id: `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            type,
            payload,
            priority,
            status: 'pending',
            createdAt: new Date().toISOString(),
            attempts: 0,
        };

        // Add to sorted set with priority as score (higher priority = lower score)
        await redis.zadd(QUEUE_KEY, -priority, JSON.stringify(job));

        res.status(201).json({ success: true, jobId: job.id });
    } catch (error) {
        console.error('Add job error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to add job' });
    }
});

// Get queue stats
app.get('/internal/jobs/stats', async (req, res) => {
    try {
        const [pending, processing, failed, dlq] = await Promise.all([
            redis.zcard(QUEUE_KEY),
            redis.llen(PROCESSING_KEY),
            redis.llen(FAILED_KEY),
            redis.llen(DLQ_KEY),
        ]);

        // Get retry statistics
        const retryStats = await getRetryStats(redis, QUEUE_KEY, PROCESSING_KEY);

        res.status(200).json({
            success: true,
            stats: { 
                pending, 
                processing, 
                failed, 
                deadLetterQueue: dlq,
                retry: retryStats
            },
        });
    } catch (error) {
        console.error('Get queue stats error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to get stats' });
    }
});

// ============== JOB PROCESSOR ==============

// Job handlers
const jobHandlers = {
    // Email notification (placeholder)
    'email:send': async (payload) => {
        console.log(`[Email] Sending email to ${payload.to}: ${payload.subject}`);
        // In production: integrate with email service (SendGrid, AWS SES, etc.)
        await simulateWork(500);
        return { sent: true };
    },

    // Analytics event tracking
    'analytics:track': async (payload) => {
        console.log(`[Analytics] Tracking event: ${payload.event}`);
        await simulateWork(100);
        return { tracked: true };
    },

    // Inventory sync (placeholder for future)
    'inventory:sync': async (payload) => {
        console.log(`[Inventory] Syncing product ${payload.productId}`);
        await simulateWork(200);
        return { synced: true };
    },

    // Order notification
    'order:notify': async (payload) => {
        console.log(`[Order] Notifying user ${payload.userId} about order ${payload.orderId}`);
        await simulateWork(300);
        return { notified: true };
    },

    // Cache invalidation
    'cache:invalidate': async (payload) => {
        console.log(`[Cache] Invalidating pattern: ${payload.pattern}`);
        const keys = await redis.keys(payload.pattern);
        if (keys.length > 0) {
            await redis.del(...keys);
        }
        return { invalidated: keys.length };
    },
};

// Simulate work for demo
function simulateWork(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Process jobs from queue
async function processJobs() {
    while (true) {
        try {
            // Get highest priority job
            const result = await redis.zpopmin(QUEUE_KEY);

            if (!result || result.length === 0) {
                // No jobs, wait and retry
                await simulateWork(1000);
                continue;
            }

            const jobStr = result[0];
            const job = JSON.parse(jobStr);

            console.log(`Processing job: ${job.id} (type: ${job.type})`);

            // Move to processing
            job.status = 'processing';
            job.startedAt = new Date().toISOString();
            await redis.lpush(PROCESSING_KEY, JSON.stringify(job));

            try {
                // Execute job handler
                const handler = jobHandlers[job.type];
                if (!handler) {
                    throw new Error(`Unknown job type: ${job.type}`);
                }

                const result = await handler(job.payload);
                job.result = result;
                job.status = 'completed';
                job.completedAt = new Date().toISOString();

                console.log(`Job completed: ${job.id}`);
            } catch (error) {
                job.status = 'failed';
                job.error = error.message;
                job.errorStack = error.stack;
                job.attempts += 1;
                job.lastFailedAt = new Date().toISOString();

                // Add to retry history
                if (!job.retryHistory) job.retryHistory = [];
                job.retryHistory.push({
                    attempt: job.attempts,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });

                console.error(`❌ Job failed: ${job.id} (attempt ${job.attempts}/${RETRY_CONFIG.maxAttempts}) - ${error.message}`);

                // Check if error is retryable
                const shouldRetry = isRetryableError(error);

                if (shouldRetry && job.attempts < RETRY_CONFIG.maxAttempts) {
                    // Calculate delay with exponential backoff + jitter
                    const delay = calculateRetryDelay(job.attempts - 1, RETRY_CONFIG);
                    const retryAt = Date.now() + delay;
                    
                    console.log(`🔄 Scheduling retry ${job.attempts + 1}/${RETRY_CONFIG.maxAttempts} in ${formatDelay(delay)}`);
                    
                    // Store retry metadata
                    job.nextRetryAt = new Date(retryAt).toISOString();
                    job.retryDelay = delay;
                    
                    // Add back to queue with delay (using score as timestamp)
                    await redis.zadd(QUEUE_KEY, retryAt, JSON.stringify(job));
                } else {
                    // Move to Dead Letter Queue (DLQ)
                    const reason = !shouldRetry ? 'Non-retryable error' : 'Max attempts reached';
                    console.error(`💀 Job moved to DLQ: ${job.id} - ${reason}`);
                    
                    job.dlqReason = reason;
                    job.movedToDlqAt = new Date().toISOString();
                    
                    await redis.lpush(DLQ_KEY, JSON.stringify(job));
                    
                    // Keep history in failed queue (for monitoring)
                    await redis.lpush(FAILED_KEY, JSON.stringify({
                        jobId: job.id,
                        type: job.type,
                        attempts: job.attempts,
                        error: job.error,
                        failedAt: job.lastFailedAt,
                        reason
                    }));
                }
            }

            // Remove from processing
            await redis.lrem(PROCESSING_KEY, 1, jobStr);
        } catch (error) {
            console.error('Job processor error:', error.message);
            await simulateWork(5000); // Wait before retry on error
        }
    }
}

// Start server with Kafka consumer
const startServer = async () => {
    try {
        // Start HTTP server
        const server = app.listen(PORT, () => {
            console.log(`Worker Service running on port ${PORT}`);
            
            // Start job processor
            processJobs().catch(console.error);
        });

        // Initialize Kafka Consumer
        const consumer = createConsumer('worker-service-group');
        
        // Kafka Event Handler - Add jobs from Kafka events to Redis Queue
        const messageHandler = async (topic, event, headers) => {
            try {
                let jobType = null;
                let payload = null;

                switch (topic) {
                    case TOPICS.EMAIL_SEND:
                        jobType = 'email:send';
                        payload = event.data || event;
                        break;
                    
                    case TOPICS.ORDER_COMPLETED:
                        jobType = 'order:notify';
                        payload = {
                            userId: event.userId,
                            orderId: event.orderId,
                            totalAmount: event.totalAmount
                        };
                        break;

                    case TOPICS.ANALYTICS_TRACK:
                        jobType = 'analytics:track';
                        payload = event;
                        break;

                    default:
                        console.log(`[Worker Service] Unhandled topic: ${topic}`);
                        return;
                }

                if (jobType && payload) {
                    // Add job to Redis queue
                    const job = {
                        id: `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                        type: jobType,
                        payload,
                        priority: 0,
                        status: 'pending',
                        createdAt: new Date().toISOString(),
                        attempts: 0,
                    };

                    await redis.zadd(QUEUE_KEY, 0, JSON.stringify(job));
                    console.log(`[Worker Service] Job added from Kafka: ${job.id} (${jobType})`);
                }

            } catch (error) {
                console.error(`[Worker Service] Error handling event from ${topic}:`, error.message);
            }
        };

        await subscribeToTopics(
            consumer,
            [TOPICS.EMAIL_SEND, TOPICS.ORDER_COMPLETED, TOPICS.ANALYTICS_TRACK],
            messageHandler
        );

        // Graceful shutdown
        const gracefulShutdown = async (signal) => {
            console.log(`${signal} received. Starting graceful shutdown...`);
            server.close(async () => {
                console.log('HTTP server closed');
                await redis.quit();
                console.log('Redis connection closed');
                
                // Disconnect Kafka
                await disconnectKafka(consumer);
                
                process.exit(0);
            });

            setTimeout(() => {
                console.error('Forcing shutdown after timeout');
                process.exit(1);
            }, 10000);
        };

        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    } catch (error) {
        console.error('Failed to start Worker Service:', error);
        process.exit(1);
    }
};

// Start the server
startServer();
