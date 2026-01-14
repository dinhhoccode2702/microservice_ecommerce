import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import { connectDB } from "./lib/db.js";
import orderRoutes from "./routes/order.route.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5005;

app.use(express.json());
app.use(cookieParser());

app.use("/api/orders", orderRoutes);

app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "order-service" });
});

app.listen(PORT, () => {
    connectDB();
    console.log(`Order Service running on port ${PORT}`);
});