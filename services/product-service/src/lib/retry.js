/**
 * Utility functions for HTTP request retry logic
 */

/**
 * Retry an HTTP request with exponential backoff
 * @param {Function} requestFn - Async function that makes the HTTP request
 * @param {Object} options - Retry options
 * @param {number} options.maxRetries - Maximum number of retries (default: 3)
 * @param {number} options.baseDelay - Base delay in milliseconds (default: 1000)
 * @param {number} options.maxDelay - Maximum delay in milliseconds (default: 10000)
 * @returns {Promise} - Result of the HTTP request
 */
export const retryHttpRequest = async (requestFn, options = {}) => {
    const {
        maxRetries = 3,
        baseDelay = 1000,
        maxDelay = 10000
    } = options;

    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await requestFn();
        } catch (error) {
            lastError = error;

            // Don't retry if it's a client error (4xx)
            if (error.response && error.response.status >= 400 && error.response.status < 500) {
                throw error;
            }

            // If this was the last attempt, throw the error
            if (attempt === maxRetries) {
                console.error(`Request failed after ${maxRetries + 1} attempts:`, error.message);
                throw error;
            }

            // Calculate delay with exponential backoff
            const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
            console.log(`Request failed, retrying in ${delay}ms (attempt ${attempt + 1}/${maxRetries + 1})`);
            
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }

    throw lastError;
};

export default { retryHttpRequest };
