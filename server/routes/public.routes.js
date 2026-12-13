import { Router } from 'express';
import { getPublicOverview } from '../controllers/public.controller.js';
import { unlock } from '../controllers/redirect.controller.js';
import { unlockLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.get('/overview', getPublicOverview);
router.post('/links/:shortCode/unlock', unlockLimiter, unlock);

export default router;
