import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './lib/db.js'; 
import authRoutes from './routes/auth.routes.js';
import { createHealthCheck, setupGracefulShutdown } from '../../shared/healthCheck.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5002;

connectDB();

// MIDDLEWARE
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Health check
app.get('/health', (req, res) => {
    res.json({status: 'ok', service: 'auth-service'});
})

app.get('/health/ready', async (req, res) => {
    const status = {mongodb: 'unknown', redis: 'unknown'};

    status.mongodb = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';   

    try {
        await redisClient.ping();
        status.redis = 'connected';
    } catch (error) {
        status.redis = 'disconnected';
    }

    const isHealthy = status.mongodb === 'connected' && status.redis === 'connected';
    res.status(isHealthy ? 200 : 503).json({ status: isHealthy ? 'ok' : 'degraded', services: status });
})

app.use('/api/auth', authRoutes);

// handle errors
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
})

const server = app.listen(PORT, () => {
    console.log(`Auth service running on port ${PORT}`);    
})

//graceful shutdown
const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down...`);
    server.close();
    await mongoose.connection.close();
    await redisClient.quit();
    console.log('Auth Service stopped');
    process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
