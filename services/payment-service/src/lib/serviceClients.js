// Helper để gọi các microservice khác

const SERVICE_URLS = {
    cart: process.env.CART_SERVICE_URL || "http://localhost:5003",
    product: process.env.PRODUCT_SERVICE_URL || "http://localhost:5002",
    coupon: process.env.COUPON_SERVICE_URL || "http://localhost:5004",
    order: process.env.ORDER_SERVICE_URL || "http://localhost:5005"
};

export const serviceClient = {
    // Gọi Cart Service
    async getCart(userId) {
        const res = await fetch(`${SERVICE_URLS.cart}/api/cart/internal/${userId}`);
        if (!res.ok) return [];
        return res.json();
    },

    async clearCart(userId) {
        const res = await fetch(`${SERVICE_URLS.cart}/api/cart/internal/${userId}/clear`, {
            method: "DELETE"
        });
        return res.json();
    },

    // Gọi Product Service
    async getProducts(productIds) {
        const res = await fetch(
            `${SERVICE_URLS.product}/api/products/internal/batch?ids=${productIds.join(",")}`
        );
        if (!res.ok) return [];
        return res.json();
    },

    async updateProductSales(productId, quantity) {
        await fetch(`${SERVICE_URLS.product}/api/products/internal/${productId}/sales`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ quantity })
        });
    },

    // Gọi Coupon Service
    async deactivateCoupon(code, userId) {
        await fetch(`${SERVICE_URLS.coupon}/api/coupons/internal/deactivate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code, userId })
        });
    },

    async createGiftCoupon(userId) {
        const res = await fetch(`${SERVICE_URLS.coupon}/api/coupons/internal/gift`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId })
        });
        return res.json();
    },

    // Gọi Order Service
    async createOrder(orderData) {
        const res = await fetch(`${SERVICE_URLS.order}/api/orders/internal/create`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(orderData)
        });
        return res.json();
    }
};