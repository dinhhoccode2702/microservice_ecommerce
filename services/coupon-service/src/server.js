import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import { connectDB } from "./lib/db.js";
import { createConsumer, subscribeToTopics, disconnectKafka, TOPICS } from "../shared/kafka.js";
import { handleOrderCompleted } from "./events/orderEventHandler.js";
import couponRoutes from "./routes/coupon.routes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3008;

connectDB();

app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "coupon-service" });
});

app.get("/health/ready", async (req, res) => {
    const mongoStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    const isHealthy = mongoStatus === 'connected';
    
    res.status(isHealthy ? 200 : 503).json({
        status: isHealthy ? 'healthy' : 'unhealthy',
        service: 'coupon-service',
        timestamp: new Date().toISOString(),
        checks: { mongodb: mongoStatus, kafka: 'subscribed' }
    });
});

app.use("/api/coupons", couponRoutes);

app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

const messageHandler = async (topic, event, headers) => {
    try {
        switch (topic) {
            case TOPICS.ORDER_COMPLETED:
                await handleOrderCompleted(event);
                break;
            default:
                console.log(`[Coupon Service] Unhandled topic: ${topic}`);
        }
    } catch (error) {
        console.error(`[Coupon Service] Error handling event from ${topic}:`, error.message);
    }
};

const startServer = async () => {
    try {
        const server = app.listen(PORT, () => {
            console.log(`Coupon Service running on port ${PORT}`);
        });

        const consumer = createConsumer('coupon-service-group');
        
        await subscribeToTopics(
            consumer,
            [TOPICS.ORDER_COMPLETED],
            messageHandler
        );

        const shutdown = async (signal) => {
            console.log(`\n[${signal}] Shutting down Coupon Service...`);
            
            server.close(async () => {
                console.log('HTTP server closed.');
                
                try {
                    await mongoose.connection.close();
                    console.log('MongoDB connection closed.');
                } catch (err) {
                    console.error('Error closing MongoDB:', err.message);
                }
                
                await disconnectKafka(consumer);
                
                console.log('Coupon Service stopped.');
                process.exit(0);
            });

            setTimeout(() => {
                console.error('Forced shutdown after timeout.');
                process.exit(1);
            }, 10000);
        };

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));

    } catch (error) {
        console.error('Failed to start Coupon Service:', error);
        process.exit(1);
    }
};

startServer();
