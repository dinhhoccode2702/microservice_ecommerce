import mongoose from "mongoose";

const couponSchema = new mongoose.Schema({
    code: {
        type: String,
        required: true,
        unique: true
    },
    discountPercentage: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    expirationDate: {
        type: Date,
        required: true
    },
    isActive: {
        type: Boolean,
        default: true
    },
    userId: {                    
        type: String,
        required: true
    }
}, { timestamps: true });

// Index
couponSchema.index({ code: 1 });
couponSchema.index({ userId: 1 });

export default mongoose.model("Coupon", couponSchema);