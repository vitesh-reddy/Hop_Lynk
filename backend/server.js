import 'dotenv/config';
import morgan from 'morgan';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

import connectDB from './config/db.js';
import authRoutes from './routes/auth.routes.js';
import urlRoutes from './routes/url.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import { errorHandler } from './middleware/error.middleware.js';
import { trackAnalytics } from './middleware/track.middleware.js';
import Url from './models/Url.model.js';
import seedDatabase from './scripts/dataSeed.js';

// ─── App Setup ───────────────────────────────────────────────
const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.join(__dirname, '../frontend/dist');

connectDB();

// ─── HTTP Request Logger ──────────────────────────────────────
const morganFormat = process.env.NODE_ENV === 'production' ? 'combined' : 'dev';
app.use(morgan(morganFormat));

// ─── Security Headers ────────────────────────────────────────
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// ─── Rate Limiting ────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many auth attempts, please try again later.' },
});

app.use(globalLimiter);

// ─── CORS ─────────────────────────────────────────────────────
app.use(
  cors({
    origin: process.env.CLIENT_URL || true,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  })
);

// ─── Body Parsing & Cookies ───────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// ─── NoSQL Injection Sanitization ────────────────────────────
app.use(mongoSanitize());

// ─── Health Check ─────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// ─── Public Redirect Route ────────────────────────────────────
app.get('/r/:shortCode', async (req, res, next) => {
  try {
    const url = await Url.findOne({ shortCode: req.params.shortCode });

    if (!url) {
      return res.status(404).json({ success: false, message: 'Short URL not found.' });
    }
    if (!url.isActive) {
      return res.status(410).json({ success: false, message: 'This link has been deactivated.' });
    }
    if (url.expiresAt && new Date() > new Date(url.expiresAt)) {
      return res.status(410).json({ success: false, message: 'This link has expired.' });
    }

    // Redirect user immediately
    res.redirect(302, url.originalUrl);

    // Fire-and-forget analytics (after redirect is sent)
    Promise.all([
      Url.findByIdAndUpdate(url._id, {
        $inc: { totalClicks: 1 },
        lastVisitedAt: new Date(),
      }),
      trackAnalytics(req, url._id),
    ]).catch((err) => console.error('Post-redirect update error:', err.message));
  } catch (err) {
    next(err);
  }
});

// ─── API Routes ───────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/urls', urlRoutes);
app.use('/api/analytics', analyticsRoutes);

// ─── API 404 Handler ──────────────────────────────────────────
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {

    return res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
  }
  return next();
});

// ─── Serve Frontend (Production) ──────────────────────────────
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
  });
}

// seedDatabase();

// ─── Global Error Handler ─────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});

export default app;
