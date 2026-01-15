import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './lib/db.js';
import { redisClient } from './lib/redis.js';
import authRoutes from './routes/auth.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Connect to database
connectDB();

// MIDDLEWARE
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Health check - basic
app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'auth-service' });
});

// Health check - detailed (kiểm tra dependencies)
app.get('/health/ready', async (req, res) => {
    const status = { mongodb: 'unknown', redis: 'unknown' };

    // Check MongoDB
    status.mongodb = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';

    // Check Redis
    try {
        await redisClient.ping();
        status.redis = 'connected';
    } catch (error) {
        status.redis = 'disconnected';
    }

    const isHealthy = status.mongodb === 'connected' && status.redis === 'connected';
    res.status(isHealthy ? 200 : 503).json({
        status: isHealthy ? 'healthy' : 'unhealthy',
        service: 'auth-service',
        timestamp: new Date().toISOString(),
        checks: status
    });
});

// Routes
app.use('/api/auth', authRoutes);

// Error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

// Start server
const server = app.listen(PORT, () => {
    console.log(`Auth service running on port ${PORT}`);
});

// Graceful shutdown
const shutdown = async (signal) => {
    console.log(`\n[${signal}] Shutting down Auth Service...`);
    
    server.close(async () => {
        console.log('HTTP server closed.');
        
        try {
            await mongoose.connection.close();
            console.log('MongoDB connection closed.');
        } catch (err) {
            console.error('Error closing MongoDB:', err.message);
        }
        
        try {
            await redisClient.quit();
            console.log('Redis connection closed.');
        } catch (err) {
            console.error('Error closing Redis:', err.message);
        }
        
        console.log('Auth Service stopped.');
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

export default app;
