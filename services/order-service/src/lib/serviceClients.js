import { httpClient } from '../../shared/httpClient.js';

const CART_SERVICE_URL = process.env.CART_SERVICE_URL || 'http://cart-service:3003';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002';
const COUPON_SERVICE_URL = process.env.COUPON_SERVICE_URL || 'http://coupon-service:3006';
const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || 'http://payment-service:3005';

// Cart Service Client
export const cartClient = {
    async getCart(userId, token) {
        const response = await httpClient.get(`${CART_SERVICE_URL}/internal/cart/${userId}`, token);
        return response.data;
    },

    async clearCart(userId, token) {
        const response = await httpClient.delete(`${CART_SERVICE_URL}/internal/cart/${userId}/clear`, token);
        return response.data;
    },
};

// Product Service Client
export const productClient = {
    async getProducts(productIds, token) {
        const response = await httpClient.post(
            `${PRODUCT_SERVICE_URL}/internal/products/batch`,
            { productIds },
            token
        );
        return response.data;
    },

    async validateStock(items, token) {
        // items: [{ productId, quantity }]
        const response = await httpClient.post(
            `${PRODUCT_SERVICE_URL}/internal/products/validate-stock`,
            { items },
            token
        );
        return response.data;
    },

    async updateStock(items, token) {
        // items: [{ productId, quantity }] - decrements stock
        const response = await httpClient.post(
            `${PRODUCT_SERVICE_URL}/internal/products/update-stock`,
            { items },
            token
        );
        return response.data;
    },
};

// Coupon Service Client
export const couponClient = {
    async validateCoupon(code, userId, token) {
        const response = await httpClient.post(
            `${COUPON_SERVICE_URL}/internal/coupon/validate`,
            { code, userId },
            token
        );
        return response.data;
    },

    async useCoupon(code, userId, orderId, token) {
        const response = await httpClient.post(
            `${COUPON_SERVICE_URL}/internal/coupon/use`,
            { code, userId, orderId },
            token
        );
        return response.data;
    },
};

// Payment Service Client
export const paymentClient = {
    async createCheckoutSession(orderData, token) {
        // orderData: { orderId, products, totalAmount, couponCode }
        const response = await httpClient.post(
            `${PAYMENT_SERVICE_URL}/internal/payment/create-session`,
            orderData,
            token
        );
        return response.data;
    },

    async verifySession(sessionId, token) {
        const response = await httpClient.get(
            `${PAYMENT_SERVICE_URL}/internal/payment/verify/${sessionId}`,
            token
        );
        return response.data;
    },
};
