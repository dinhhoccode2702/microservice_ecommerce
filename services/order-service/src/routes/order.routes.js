import express from "express";
import { 
    createOrder,
    getUserOrders,
    getOrderById,
    getOrderBySessionId,
    getAllOrders,
    updateOrderStatus
} from "../controllers/order.controller.js";
import { protectRoute, adminRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

// User routes
router.get("/", protectRoute, getUserOrders);
router.get("/:id", protectRoute, getOrderById);

// Internal routes (gọi từ service khác)
router.post("/internal/create", createOrder);
router.get("/internal/session/:sessionId", getOrderBySessionId);

// Admin routes
router.get("/admin/all", adminRoute, getAllOrders);
router.put("/admin/:id/status", adminRoute, updateOrderStatus);

export default router;