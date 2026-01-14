import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import { connectDB } from "./lib/db.js";
import cartRoutes from "./routes/cart.route.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5003;

app.use(express.json());
app.use(cookieParser());

app.use("/api/cart", cartRoutes);

app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "cart-service" });
});

app.listen(PORT, () => {
    connectDB();
    console.log(`Cart Service running on port ${PORT}`);
});