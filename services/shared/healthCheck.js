// Shared Health Check & Graceful Shutdown utilities

/**
 * Tạo health check handler
 * @param {object} dependencies - { mongodb, redis, ... }
 */
export const createHealthCheck = (dependencies = {}) => {
    const startTime = Date.now();

    return async (req, res) => {
        const checks = {};
        let isHealthy = true;

        // Check MongoDB
        if (dependencies.mongoose) {
            const state = dependencies.mongoose.connection.readyState;
            const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
            checks.mongodb = {
                status: states[state] || 'unknown',
                isHealthy: state === 1,
            };
            if (state !== 1) isHealthy = false;
        }

        // Check Redis
        if (dependencies.redis) {
            const status = dependencies.redis.status;
            checks.redis = {
                status,
                isHealthy: status === 'ready',
            };
            if (status !== 'ready') isHealthy = false;
        }

        const uptime = Math.floor((Date.now() - startTime) / 1000);

        res.status(isHealthy ? 200 : 503).json({
            status: isHealthy ? 'healthy' : 'unhealthy',
            service: process.env.SERVICE_NAME || 'unknown',
            timestamp: new Date().toISOString(),
            uptime: `${uptime}s`,
            checks,
            memory: {
                used: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
                total: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB`,
            },
        });
    };
};

/**
 * Setup graceful shutdown
 * @param {object} server - Express server
 * @param {object} connections - { mongoose, redis, ... }
 */
export const setupGracefulShutdown = (server, connections = {}) => {
    const shutdown = async (signal) => {
        console.log(`\n[${signal}] Graceful shutdown started...`);

        // Stop accepting new connections
        server.close(async () => {
            console.log('HTTP server closed.');

            // Close MongoDB
            if (connections.mongoose) {
                try {
                    await connections.mongoose.connection.close();
                    console.log('MongoDB connection closed.');
                } catch (err) {
                    console.error('Error closing MongoDB:', err.message);
                }
            }

            // Close Redis
            if (connections.redis) {
                try {
                    await connections.redis.quit();
                    console.log('Redis connection closed.');
                } catch (err) {
                    console.error('Error closing Redis:', err.message);
                }
            }

            console.log('Graceful shutdown completed.');
            process.exit(0);
        });

        // Force shutdown after 30s
        setTimeout(() => {
            console.error('Forced shutdown after timeout.');
            process.exit(1);
        }, 30000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('uncaughtException', (err) => {
        console.error('Uncaught Exception:', err);
        shutdown('uncaughtException');
    });
};

export default { createHealthCheck, setupGracefulShutdown };
