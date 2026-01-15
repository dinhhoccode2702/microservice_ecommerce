import express from 'express';

const router = express.Router();
const DLQ_KEY = 'worker:dlq';
const QUEUE_KEY = 'worker:jobs';

/**
 * Get Dead Letter Queue jobs
 * GET /internal/dlq?page=1&limit=10
 */
router.get('/', async (req, res) => {
    try {
        const { redis } = req.app.locals;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const start = (page - 1) * limit;
        const end = start + limit - 1;

        // Get DLQ jobs with pagination
        const dlqJobs = await redis.lrange(DLQ_KEY, start, end);
        const total = await redis.llen(DLQ_KEY);

        const jobs = dlqJobs.map(job => JSON.parse(job));

        res.json({
            success: true,
            data: {
                jobs,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit)
                }
            }
        });
    } catch (error) {
        console.error('Get DLQ error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to get DLQ jobs' });
    }
});

/**
 * Retry a DLQ job manually
 * POST /internal/dlq/:jobId/retry
 */
router.post('/:jobId/retry', async (req, res) => {
    try {
        const { redis } = req.app.locals;
        const { jobId } = req.params;

        // Find job in DLQ
        const dlqJobs = await redis.lrange(DLQ_KEY, 0, -1);
        let foundJob = null;
        let foundIndex = -1;

        for (let i = 0; i < dlqJobs.length; i++) {
            const job = JSON.parse(dlqJobs[i]);
            if (job.id === jobId) {
                foundJob = job;
                foundIndex = i;
                break;
            }
        }

        if (!foundJob) {
            return res.status(404).json({ success: false, message: 'Job not found in DLQ' });
        }

        // Reset job for retry
        foundJob.status = 'pending';
        foundJob.attempts = 0;
        foundJob.error = null;
        foundJob.errorStack = null;
        foundJob.dlqReason = null;
        foundJob.movedToDlqAt = null;
        foundJob.retriedFromDlqAt = new Date().toISOString();
        foundJob.retryHistory = foundJob.retryHistory || [];

        // Remove from DLQ (by index)
        const tempValue = `__temp_${Date.now()}`;
        await redis.lset(DLQ_KEY, foundIndex, tempValue);
        await redis.lrem(DLQ_KEY, 1, tempValue);

        // Add back to main queue
        const priority = foundJob.priority || 5;
        await redis.zadd(QUEUE_KEY, -priority, JSON.stringify(foundJob));

        console.log(`✅ Job ${jobId} moved from DLQ back to queue`);

        res.json({
            success: true,
            message: 'Job moved back to queue',
            job: foundJob
        });
    } catch (error) {
        console.error('Retry DLQ job error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to retry job' });
    }
});

/**
 * Delete a DLQ job permanently
 * DELETE /internal/dlq/:jobId
 */
router.delete('/:jobId', async (req, res) => {
    try {
        const { redis } = req.app.locals;
        const { jobId } = req.params;

        // Find and remove job from DLQ
        const dlqJobs = await redis.lrange(DLQ_KEY, 0, -1);
        let deleted = false;

        for (let i = 0; i < dlqJobs.length; i++) {
            const job = JSON.parse(dlqJobs[i]);
            if (job.id === jobId) {
                const tempValue = `__temp_${Date.now()}`;
                await redis.lset(DLQ_KEY, i, tempValue);
                await redis.lrem(DLQ_KEY, 1, tempValue);
                deleted = true;
                break;
            }
        }

        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Job not found in DLQ' });
        }

        console.log(`🗑️ Job ${jobId} deleted from DLQ`);

        res.json({
            success: true,
            message: 'Job deleted from DLQ'
        });
    } catch (error) {
        console.error('Delete DLQ job error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to delete job' });
    }
});

/**
 * Clear entire DLQ
 * DELETE /internal/dlq
 */
router.delete('/', async (req, res) => {
    try {
        const { redis } = req.app.locals;
        const count = await redis.llen(DLQ_KEY);
        
        if (count === 0) {
            return res.json({ success: true, message: 'DLQ is already empty', count: 0 });
        }

        await redis.del(DLQ_KEY);

        console.log(`🗑️ Cleared ${count} jobs from DLQ`);

        res.json({
            success: true,
            message: 'DLQ cleared',
            count
        });
    } catch (error) {
        console.error('Clear DLQ error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to clear DLQ' });
    }
});

export default router;
