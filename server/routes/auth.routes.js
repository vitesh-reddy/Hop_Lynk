import { Router } from 'express';
import { signup, login, logout, getMe, demoLogin, deleteAccount } from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { blockDemoWrites } from '../middleware/demo.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

// Only the routes that check credentials are limited, so loading pages
// (each one calls /me) never locks a signed-in user out
router.post('/signup', authLimiter, signup);
router.post('/login', authLimiter, login);
router.post('/demo', authLimiter, demoLogin);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.delete('/me', authLimiter, protect, blockDemoWrites, deleteAccount);

export default router;
