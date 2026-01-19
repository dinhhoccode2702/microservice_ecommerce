import express from "express";
import { 
    getCoupon, 
    validateCoupon, 
    createCoupon,
    deactivateCoupon,
    createGiftCoupon
} from "../controllers/coupon.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/", protectRoute, getCoupon);
router.post("/validate", protectRoute, validateCoupon);
router.post("/", protectRoute, createCoupon);
router.post("/deactivate", protectRoute, deactivateCoupon);

router.post("/internal/gift", createGiftCoupon);
router.post("/internal/validate", validateCoupon);

export default router;
