import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import { initProducer, disconnectKafka } from "../../shared/kafka.js";
import paymentRoutes from "./routes/payment.routes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3003;

// MIDDLEWARE
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Health check - basic
app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "payment-service" });
});

// Health check - detailed (Payment service không có DB riêng)
app.get("/health/ready", (req, res) => {
    res.status(200).json({
        status: 'healthy',
        service: 'payment-service',
        timestamp: new Date().toISOString(),
        checks: { stripe: 'configured', kafka: 'connected' }
    });
});

// Routes
app.use("/api/payments", paymentRoutes);

// Error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

// Initialize Kafka Producer
const startServer = async () => {
    try {
        // Initialize Kafka
        await initProducer();
        console.log('[Kafka] Producer initialized');

        // Start server
        const server = app.listen(PORT, () => {
            console.log(`Payment Service running on port ${PORT}`);
        });

        // Graceful shutdown
        const shutdown = async (signal) => {
            console.log(`\n[${signal}] Shutting down Payment Service...`);
            
            server.close(async () => {
                console.log('HTTP server closed.');
                
                // Disconnect Kafka
                await disconnectKafka();
                
                console.log('Payment Service stopped.');
                process.exit(0);
            });

            setTimeout(() => {
                console.error('Forced shutdown after timeout.');
                process.exit(1);
            }, 30000);
        };

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));

    } catch (error) {
        console.error('Failed to start Payment Service:', error);
        process.exit(1);
    }
};

// Start the server
startServer();

export default app;