import Cart from "../models/cart.model.js";

// Lấy cart của user
export const getCartProducts = async (req, res) => {
    try {
        const cart = await Cart.findOne({ userId: req.user._id });
        
        if (!cart || cart.items.length === 0) {
            return res.json([]);
        }

        res.json(cart.items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// Thêm vào cart
export const addToCart = async (req, res) => {
    try {
        const { productId } = req.body;
        const userId = req.user._id;

        let cart = await Cart.findOne({ userId });

        if (!cart) {
            // Tạo cart mới nếu chưa có
            cart = new Cart({ userId, items: [] });
        }

        // Kiểm tra product đã có trong cart chưa
        const existingItem = cart.items.find(
            item => item.productId === productId
        );

        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            cart.items.push({ productId, quantity: 1 });
        }

        await cart.save();
        res.json(cart.items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// Xóa khỏi cart hoặc giảm số lượng
export const removeAllFromCart = async (req, res) => {
    try {
        const { productId } = req.body;
        const userId = req.user._id;

        const cart = await Cart.findOne({ userId });
        
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        cart.items = cart.items.filter(item => item.productId !== productId);
        await cart.save();
        
        res.json(cart.items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// Cập nhật số lượng
export const updateQuantity = async (req, res) => {
    try {
        const { id: productId } = req.params;
        const { quantity } = req.body;
        const userId = req.user._id;

        const cart = await Cart.findOne({ userId });
        
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }

        const item = cart.items.find(item => item.productId === productId);
        
        if (!item) {
            return res.status(404).json({ message: "Item not found in cart" });
        }

        if (quantity === 0) {
            cart.items = cart.items.filter(item => item.productId !== productId);
        } else {
            item.quantity = quantity;
        }

        await cart.save();
        res.json(cart.items);
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// Xóa toàn bộ cart (sau khi checkout)
export const clearCart = async (req, res) => {
    try {
        const userId = req.user._id;
        
        await Cart.findOneAndUpdate(
            { userId },
            { items: [] }
        );
        
        res.json({ message: "Cart cleared" });
        
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};