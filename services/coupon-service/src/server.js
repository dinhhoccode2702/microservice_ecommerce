import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import { connectDB } from "./lib/db.js";
import couponRoutes from "./routes/coupon.route.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5004;

app.use(express.json());
app.use(cookieParser());

app.use("/api/coupons", couponRoutes);

app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "coupon-service" });
});

app.listen(PORT, () => {
    connectDB();
    console.log(`Coupon Service running on port ${PORT}`);
});