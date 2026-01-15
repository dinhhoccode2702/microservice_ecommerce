import express from 'express';
import dotenv from 'dotenv';
import Redis from 'ioredis';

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

// Job Queue Keys
const QUEUE_KEY = 'worker:jobs';
const PROCESSING_KEY = 'worker:processing';
const FAILED_KEY = 'worker:failed';

// Middlewares
app.use(express.json());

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
        dependencies: { redis: redisStatus },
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
        const [pending, processing, failed] = await Promise.all([
            redis.zcard(QUEUE_KEY),
            redis.llen(PROCESSING_KEY),
            redis.llen(FAILED_KEY),
        ]);

        res.status(200).json({
            success: true,
            stats: { pending, processing, failed },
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
                job.attempts += 1;

                console.error(`Job failed: ${job.id} - ${error.message}`);

                // Retry logic (max 3 attempts)
                if (job.attempts < 3) {
                    console.log(`Retrying job: ${job.id} (attempt ${job.attempts + 1})`);
                    await redis.zadd(QUEUE_KEY, -(job.priority - 1), JSON.stringify(job));
                } else {
                    // Move to failed queue
                    await redis.lpush(FAILED_KEY, JSON.stringify(job));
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

// Start server
const server = app.listen(PORT, () => {
    console.log(`Worker Service running on port ${PORT}`);

    // Start job processor
    processJobs().catch(console.error);
});

// Graceful shutdown
const gracefulShutdown = async (signal) => {
    console.log(`${signal} received. Starting graceful shutdown...`);
    server.close(async () => {
        console.log('HTTP server closed');
        await redis.quit();
        console.log('Redis connection closed');
        process.exit(0);
    });

    setTimeout(() => {
        console.error('Forcing shutdown after timeout');
        process.exit(1);
    }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
