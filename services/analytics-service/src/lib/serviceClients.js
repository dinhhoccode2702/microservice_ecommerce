import { httpClient } from '../../shared/httpClient.js';

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:3001';
const ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'http://order-service:3004';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002';

// Auth Client
export const authClient = {
    async getUserStats() {
        const response = await httpClient.get(`${AUTH_SERVICE_URL}/internal/users/stats`);
        return response.data;
    },
};

// Order Client
export const orderClient = {
    async getOrdersAnalytics(startDate, endDate) {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);

        const url = `${ORDER_SERVICE_URL}/internal/analytics${params.toString() ? '?' + params.toString() : ''}`;
        const response = await httpClient.get(url);
        return response.data;
    },
};

// Product Client
export const productClient = {
    async getProductStats() {
        const response = await httpClient.get(`${PRODUCT_SERVICE_URL}/internal/products/stats`);
        return response.data;
    },
};
