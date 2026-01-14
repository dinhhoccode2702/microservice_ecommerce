import express from 'express';
import {
    signup,
    login,
    logout,
    refreshToken,
    getProfile,
    // validateToken,
    // getUserStats,
} from '../controllers/auth.controller.js';
import { protectRoute } from '../middleware/auth.middleware.js';

const router = express.Router();

// Public routes
router.post('/signup', signup);
router.post('/login', login);
router.post('/logout', logout);
router.post('/refresh-token', refreshToken);

// Protected routes
router.get('/profile', protectRoute, getProfile);

// // Internal routes for other services
// router.post('/validate', validateToken);
// router.get('/internal/validate', validateToken); // GET version for httpClient
// router.get('/internal/users/stats', getUserStats);

export default router;
