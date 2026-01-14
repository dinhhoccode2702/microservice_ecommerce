import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import paymentRoutes from "./routes/payment.route.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5006;

app.use(express.json());
app.use(cookieParser());

app.use("/api/payments", paymentRoutes);

app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "payment-service" });
});

app.listen(PORT, () => {
    console.log(`Payment Service running on port ${PORT}`);
});