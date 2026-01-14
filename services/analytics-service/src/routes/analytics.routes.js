import express from "express";
import { 
    getAnalyticsData, 
    getDailySalesData,
    getTopProducts
} from "../controllers/analytics.controller.js";
import { adminRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

// Tất cả routes đều yêu cầu admin
router.get("/", adminRoute, getAnalyticsData);
router.get("/daily-sales", adminRoute, getDailySalesData);
router.get("/top-products", adminRoute, getTopProducts);

export default router;