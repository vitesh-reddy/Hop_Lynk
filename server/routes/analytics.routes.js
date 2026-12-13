import { Router } from 'express';
import { getAnalytics, exportClicks } from '../controllers/analytics.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = Router();

router.use(protect);

router.get('/:urlId', getAnalytics);
router.get('/:urlId/clicks.csv', exportClicks);

export default router;
