import axios from 'axios';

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

    client.interceptors.request.use(
        (config) => {
            if (config.authToken) {
                config.headers.Authorization = `Bearer ${config.authToken}`;
            }
            config.metadata = { startTime: Date.now() };
            return config;
        },
        (error) => Promise.reject(error)
    );

    client.interceptors.response.use(
        (response) => {
            const duration = Date.now() - response.config.metadata.startTime;
            console.log(`[${response.config.method?.toUpperCase()}] ${response.config.url} - ${response.status} (${duration}ms)`);
            return response;
        },
        async (error) => {
            const config = error.config;

            if (!config || !config.__retryCount) {
                config.__retryCount = 0;
            }

            const shouldRetry = 
                !error.response ||
                (error.response.status >= 500 && error.response.status <= 599);

            if (shouldRetry && config.__retryCount < maxRetries) {
                config.__retryCount += 1;

                const delay = retryDelay * Math.pow(2, config.__retryCount - 1);
                
                console.log(`[RETRY ${config.__retryCount}/${maxRetries}] ${config.url} - waiting ${delay}ms`);
                
                await new Promise(resolve => setTimeout(resolve, delay));
                
                return client(config);
            }

            const duration = config.metadata ? Date.now() - config.metadata.startTime : 0;
            console.error(`[ERROR] ${config?.method?.toUpperCase()} ${config?.url} - ${error.response?.status || 'NETWORK_ERROR'} (${duration}ms)`);
            
            return Promise.reject(error);
        }
    );

    return client;
};

export const getAuthToken = (req) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.substring(7);
    }
    return null;
};

export default { createServiceClient, getAuthToken };
