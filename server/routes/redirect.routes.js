import { Router } from 'express';
import { redirect } from '../controllers/redirect.controller.js';
import { redirectLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.get('/:shortCode', redirectLimiter, redirect);

export default router;
