import Coupon from "../models/coupon.model.js";

export const getCoupon = async (req, res) => {
    try {
        const coupon = await Coupon.findOne({ 
            userId: req.user._id, 
            isActive: true 
        });
        res.json(coupon || null);
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const validateCoupon = async (req, res) => {
    try {
        const { code } = req.body;
        
        const coupon = await Coupon.findOne({
            code: code,
            userId: req.user._id,
            isActive: true
        });

        if (!coupon) {
            return res.status(404).json({ message: "Coupon not found" });
        }

        if (coupon.expirationDate < new Date()) {
            coupon.isActive = false;
            await coupon.save();
            return res.status(404).json({ message: "Coupon expired" });
        }

        res.json({
            message: "Coupon is valid",
            code: coupon.code,
            discountPercentage: coupon.discountPercentage
        });
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const createCoupon = async (req, res) => {
    try {
        const { code, discountPercentage, expirationDate, userId } = req.body;

        const coupon = new Coupon({
            code,
            discountPercentage,
            expirationDate,
            userId: userId || req.user._id
        });

        await coupon.save();
        res.status(201).json(coupon);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const deactivateCoupon = async (req, res) => {
    try {
        const { code } = req.body;
        
        const coupon = await Coupon.findOneAndUpdate(
            { code, userId: req.user._id },
            { isActive: false },
            { new: true }
        );

        if (!coupon) {
            return res.status(404).json({ message: "Coupon not found" });
        }

        res.json({ message: "Coupon deactivated" });
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const createGiftCoupon = async (req, res) => {
    try {
        const { userId } = req.body;
        
        await Coupon.findOneAndDelete({ userId });

        const coupon = new Coupon({
            code: "GIFT" + Math.random().toString(36).substring(2, 8).toUpperCase(),
            discountPercentage: 10,
            expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            userId
        });

        await coupon.save();
        res.status(201).json(coupon);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};
