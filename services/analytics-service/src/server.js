import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import { redisClient } from "./lib/redis.js";
import analyticsRoutes from "./routes/analytics.routes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3007;

// MIDDLEWARE
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Health check - basic
app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "analytics-service" });
});

// Health check - detailed
app.get("/health/ready", async (req, res) => {
    let redisStatus = 'disconnected';
    
    try {
        await redisClient.ping();
        redisStatus = 'connected';
    } catch (error) {
        redisStatus = 'disconnected';
    }

    const isHealthy = redisStatus === 'connected';
    res.status(isHealthy ? 200 : 503).json({
        status: isHealthy ? 'healthy' : 'unhealthy',
        service: 'analytics-service',
        timestamp: new Date().toISOString(),
        checks: { redis: redisStatus }
    });
});

// Routes
app.use("/api/analytics", analyticsRoutes);

// Error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

// Start server
const server = app.listen(PORT, () => {
    console.log(`Analytics Service running on port ${PORT}`);
});

// Graceful shutdown
const shutdown = async (signal) => {
    console.log(`\n[${signal}] Shutting down Analytics Service...`);
    
    server.close(async () => {
        console.log('HTTP server closed.');
        
        try {
            await redisClient.quit();
            console.log('Redis connection closed.');
        } catch (err) {
            console.error('Error closing Redis:', err.message);
        }
        
        console.log('Analytics Service stopped.');
        process.exit(0);
    });

    setTimeout(() => {
        console.error('Forced shutdown after timeout.');
        process.exit(1);
    }, 30000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;