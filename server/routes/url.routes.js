import { Router } from 'express';
import {
  createUrl,
  getUrls,
  getUrl,
  updateUrl,
  deleteUrl,
  toggleUrl,
} from '../controllers/url.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { blockDemoWrites } from '../middleware/demo.middleware.js';

const router = Router();

router.use(protect); // All URL routes require auth

router.route('/').get(getUrls).post(blockDemoWrites, createUrl);
router.route('/:id').get(getUrl).patch(blockDemoWrites, updateUrl).delete(blockDemoWrites, deleteUrl);
router.patch('/:id/toggle', blockDemoWrites, toggleUrl);

export default router;
