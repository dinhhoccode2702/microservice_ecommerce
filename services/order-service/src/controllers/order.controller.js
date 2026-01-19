import Order from "../models/order.model.js";

export const createOrder = async (req, res) => {
    try {
        const { userId, products, totalAmount, stripeSessionId } = req.body;

        const order = new Order({
            userId,
            products,
            totalAmount,
            stripeSessionId,
            status: "completed"
        });

        await order.save();
        res.status(201).json(order);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getUserOrders = async (req, res) => {
    try {
        const orders = await Order.find({ userId: req.user._id })
            .sort({ createdAt: -1 });
        
        res.json(orders);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getOrderById = async (req, res) => {
    try {
        const order = await Order.findOne({
            _id: req.params.id,
            userId: req.user._id
        });

        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }

        res.json(order);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getOrderBySessionId = async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        const order = await Order.findOne({ stripeSessionId: sessionId });

        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }

        res.json(order);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getAllOrders = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        let query = {};
        
        if (startDate && endDate) {
            query.createdAt = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }

        const orders = await Order.find(query).sort({ createdAt: -1 });
        res.json(orders);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const updateOrderStatus = async (req, res) => {
    try {
        const { status } = req.body;
        
        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        );

        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }

        res.json(order);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};
