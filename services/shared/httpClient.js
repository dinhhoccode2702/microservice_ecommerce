// Shared HTTP Client với Retry Pattern & Exponential Backoff
// Phase 7: Inter-service Communication

import axios from 'axios';

/**
 * Tạo HTTP client với retry logic
 * @param {string} baseURL - Base URL của service
 * @param {object} options - Cấu hình
 */
export const createServiceClient = (baseURL, options = {}) => {
    const {
        timeout = 5000,
        maxRetries = 3,
        retryDelay = 1000,
    } = options;

    const client = axios.create({
        baseURL,
        timeout,
        headers: {
            'Content-Type': 'application/json',
        },
    });

    // Request interceptor - Forward auth token
    client.interceptors.request.use(
        (config) => {
            // Nếu có token trong request, forward nó
            if (config.authToken) {
                config.headers.Authorization = `Bearer ${config.authToken}`;
            }
            config.metadata = { startTime: Date.now() };
            return config;
        },
        (error) => Promise.reject(error)
    );

    // Response interceptor - Retry logic
    client.interceptors.response.use(
        (response) => {
            const duration = Date.now() - response.config.metadata.startTime;
            console.log(`[${response.config.method?.toUpperCase()}] ${response.config.url} - ${response.status} (${duration}ms)`);
            return response;
        },
        async (error) => {
            const config = error.config;

            // Khởi tạo retry count
            if (!config || !config.__retryCount) {
                config.__retryCount = 0;
            }

            // Chỉ retry với network errors hoặc 5xx errors
            const shouldRetry = 
                !error.response || // Network error
                (error.response.status >= 500 && error.response.status <= 599); // 5xx errors

            if (shouldRetry && config.__retryCount < maxRetries) {
                config.__retryCount += 1;

                // Exponential backoff: 1s, 2s, 4s
                const delay = retryDelay * Math.pow(2, config.__retryCount - 1);
                
                console.log(`[RETRY ${config.__retryCount}/${maxRetries}] ${config.url} - waiting ${delay}ms`);
                
                await new Promise(resolve => setTimeout(resolve, delay));
                
                return client(config);
            }

            // Log error
            const duration = config.metadata ? Date.now() - config.metadata.startTime : 0;
            console.error(`[ERROR] ${config?.method?.toUpperCase()} ${config?.url} - ${error.response?.status || 'NETWORK_ERROR'} (${duration}ms)`);
            
            return Promise.reject(error);
        }
    );

    return client;
};

/**
 * Helper để forward auth header từ request gốc
 */
export const getAuthToken = (req) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7);
    }
    return null;
};

/**
 * Wrapper để gọi service khác với auth token
 */
export const callService = async (client, method, url, data = null, req = null) => {
    const config = {};
    
    if (req) {
        config.authToken = getAuthToken(req);
    }

    switch (method.toLowerCase()) {
        case 'get':
            return client.get(url, config);
        case 'post':
            return client.post(url, data, config);
        case 'put':
            return client.put(url, data, config);
        case 'delete':
            return client.delete(url, { ...config, data });
        default:
            throw new Error(`Unsupported method: ${method}`);
    }
};

export default createServiceClient;
