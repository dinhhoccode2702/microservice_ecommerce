import { createServiceClient } from '../../../shared/httpClient.js';

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3002';

export const authClient = createServiceClient(AUTH_SERVICE_URL);
export const productClient = createServiceClient(PRODUCT_SERVICE_URL);

// Validate token
export const validateToken = async (token) => {
    try {
        const response = await authClient.post('/api/auth/validate', { token });
        return response.data;
    } catch (error) {
        console.error('Auth validation error:', error.message);
        return { valid: false };
    }
};

// Get product details
export const getProductById = async (productId) => {
    try {
        const response = await productClient.get(`/api/products/${productId}`);
        return response.data.product;
    } catch (error) {
        console.error('Get product error:', error.message);
        return null;
    }
};
