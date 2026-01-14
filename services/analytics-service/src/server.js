import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import analyticsRoutes from "./routes/analytics.route.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5007;

app.use(express.json());
app.use(cookieParser());

app.use("/api/analytics", analyticsRoutes);

app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "analytics-service" });
});

app.listen(PORT, () => {
    console.log(`Analytics Service running on port ${PORT}`);
});