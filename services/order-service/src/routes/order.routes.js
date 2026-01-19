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

router.get("/", protectRoute, getUserOrders);
router.get("/:id", protectRoute, getOrderById);

router.post("/internal/create", createOrder);
router.get("/internal/session/:sessionId", getOrderBySessionId);
router.get("/internal/all", getAllOrders);

router.get("/admin/all", adminRoute, getAllOrders);
router.put("/admin/:id/status", adminRoute, updateOrderStatus);

export default router;
