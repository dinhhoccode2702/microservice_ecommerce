import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    userId: {
        type: String,           
        required: true,
        index: true
    },
    products: [
        {
            productId: {
                type: String,   
                required: true
            },
            quantity: {
                type: Number,
                required: true,
                min: 1
            },
            price: {
                type: Number,
                required: true
            }
        }
    ],
    totalAmount: {
        type: Number,
        required: true
    },
    stripeSessionId: {
        type: String,
        unique: true,
        sparse: true
    },
    status: {
        type: String,
        enum: ["pending", "processing", "completed", "cancelled"],
        default: "pending"
    }
}, { timestamps: true });

// Indexes
orderSchema.index({ stripeSessionId: 1 });
orderSchema.index({ createdAt: -1 });

export default mongoose.model("Order", orderSchema);