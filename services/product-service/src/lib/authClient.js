import { createServiceClient } from '../../../shared/httpClient.js';

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';

const authClient = createServiceClient(AUTH_SERVICE_URL);

/**
 * Validate JWT token với Auth Service
 */
export const validateToken = async (token) => {
    try {
        const response = await authClient.post('/api/auth/validate', { token });
        return response.data;
    } catch (error) {
        console.error('Auth validation error:', error.message);
        return { valid: false };
    }
};

export default authClient;
