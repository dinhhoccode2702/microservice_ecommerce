import { redisClient } from "../lib/redis.js";

const getCartKey = (userId) => `cart:${userId}`;

export const getCartProducts = async (req, res) => {
    try {
        const cartKey = getCartKey(req.user._id);
        const cartData = await redisClient.get(cartKey);
        
        if (!cartData) {
            return res.json([]);
        }

        const items = JSON.parse(cartData);
        res.json(items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const addToCart = async (req, res) => {
    try {
        const { productId } = req.body;
        const userId = req.user._id;
        const cartKey = getCartKey(userId);

        const cartData = await redisClient.get(cartKey);
        let items = cartData ? JSON.parse(cartData) : [];

        const existingItemIndex = items.findIndex(
            item => item.productId === productId
        );

        if (existingItemIndex !== -1) {
            items[existingItemIndex].quantity += 1;
        } else {
            items.push({ productId, quantity: 1 });
        }

        await redisClient.setex(cartKey, 7 * 24 * 60 * 60, JSON.stringify(items));
        res.json(items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const removeAllFromCart = async (req, res) => {
    try {
        const { productId } = req.body;
        const userId = req.user._id;
        const cartKey = getCartKey(userId);

        const cartData = await redisClient.get(cartKey);
        if (!cartData) {
            return res.status(404).json({ message: "Cart not found" });
        }

        let items = JSON.parse(cartData);
        items = items.filter(item => item.productId !== productId);
        
        await redisClient.setex(cartKey, 7 * 24 * 60 * 60, JSON.stringify(items));
        res.json(items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const updateQuantity = async (req, res) => {
    try {
        const { id: productId } = req.params;
        const { quantity } = req.body;
        const userId = req.user._id;
        const cartKey = getCartKey(userId);

        const cartData = await redisClient.get(cartKey);
        if (!cartData) {
            return res.status(404).json({ message: "Cart not found" });
        }

        let items = JSON.parse(cartData);
        const itemIndex = items.findIndex(item => item.productId === productId);
        
        if (itemIndex === -1) {
            return res.status(404).json({ message: "Item not found in cart" });
        }

        if (quantity === 0) {
            items = items.filter(item => item.productId !== productId);
        } else {
            items[itemIndex].quantity = quantity;
        }

        await redisClient.setex(cartKey, 7 * 24 * 60 * 60, JSON.stringify(items));
        res.json(items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const clearCart = async (req, res) => {
    try {
        const userId = req.user._id;
        const cartKey = getCartKey(userId);
        
        await redisClient.del(cartKey);
        
        res.json({ message: "Cart cleared" });
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};
