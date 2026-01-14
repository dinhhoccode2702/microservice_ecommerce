import Coupon from "../models/coupon.model.js";

// Lấy coupon của user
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

// Validate coupon code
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

// Tạo coupon mới (được gọi sau khi checkout thành công)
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

// Deactivate coupon (sau khi sử dụng)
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
        
        // Xóa coupon cũ của user nếu có
        await Coupon.findOneAndDelete({ userId });

        // Tạo coupon mới
        const coupon = new Coupon({
            code: "GIFT" + Math.random().toString(36).substring(2, 8).toUpperCase(),
            discountPercentage: 10,
            expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 ngày
            userId
        });

        await coupon.save();
        res.status(201).json(coupon);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};