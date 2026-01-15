// Retry Strategy với Exponential Backoff + Jitter
// Task 7: Email Fail Cần Retry

/**
 * Tính delay time cho retry attempt tiếp theo
 * Formula: min(maxDelay, initialDelay * (multiplier ^ attempt)) + jitter
 * 
 * @param {number} attempt - Current attempt number (0-based)
 * @param {object} config - Retry configuration
 * @returns {number} - Delay in milliseconds
 */
export const calculateRetryDelay = (attempt, config) => {
    const {
        initialDelay = 1000,
        maxDelay = 300000,
        backoffMultiplier = 2,
        jitterFactor = 0.1
    } = config;

    // Exponential backoff: 1s, 2s, 4s, 8s, 16s, 32s...
    let delay = initialDelay * Math.pow(backoffMultiplier, attempt);
    
    // Cap at maxDelay
    delay = Math.min(delay, maxDelay);
    
    // Add jitter (±10% random variation)
    // Prevents thundering herd problem
    const jitter = delay * jitterFactor * (Math.random() * 2 - 1);
    delay = Math.floor(delay + jitter);
    
    return Math.max(0, delay);
};

/**
 * Check if error is retryable
 * Transient errors: network timeout, 5xx, connection refused
 * Permanent errors: 4xx (except 429), invalid data
 */
export const isRetryableError = (error) => {
    // Network errors - Always retry
    if (error.code === 'ECONNREFUSED' || 
        error.code === 'ETIMEDOUT' || 
        error.code === 'ENOTFOUND') {
        return true;
    }

    // HTTP errors
    if (error.response) {
        const status = error.response.status;
        
        // 5xx errors - Server errors, retry
        if (status >= 500 && status < 600) return true;
        
        // 429 - Rate limit, retry with backoff
        if (status === 429) return true;
        
        // 408 - Request timeout, retry
        if (status === 408) return true;
        
        // 4xx - Client errors, DON'T retry (except above)
        if (status >= 400 && status < 500) return false;
    }

    // Default: Retry for unknown errors
    return true;
};

/**
 * Format human-readable delay
 */
export const formatDelay = (ms) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
};

/**
 * Get retry stats
 */
export const getRetryStats = (job) => {
    const { attempts = 0, maxAttempts = 5, error, retryHistory = [] } = job;
    
    return {
        currentAttempt: attempts,
        remainingAttempts: Math.max(0, maxAttempts - attempts),
        failureRate: attempts > 0 ? (attempts / maxAttempts * 100).toFixed(1) + '%' : '0%',
        lastError: error,
        retryHistory: retryHistory.slice(-3) // Last 3 attempts
    };
};

export default {
    calculateRetryDelay,
    isRetryableError,
    formatDelay,
    getRetryStats
};
