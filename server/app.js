import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.routes.js';
import urlRoutes from './routes/url.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import publicRoutes from './routes/public.routes.js';
import redirectRoutes from './routes/redirect.routes.js';
import { requestLogger } from './middleware/logger.middleware.js';
import { securityHeaders } from './middleware/security.middleware.js';
import { corsMiddleware } from './middleware/cors.middleware.js';
import { globalLimiter } from './middleware/rateLimit.middleware.js';
import { applyBodyParsers } from './middleware/parsers.middleware.js';
import { apiNotFound, notFound } from './middleware/notFound.middleware.js';
import { errorHandler } from './middleware/error.middleware.js';

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.join(__dirname, '../client/dist');

// Behind a proxy such as Vercel's edge or a load balancer, req.ip must come
// from X-Forwarded-For, or every visitor shares the proxy's IP and its rate
// limit. Set TRUST_PROXY to the number of proxies in front of the API.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || (process.env.VERCEL ? 1 : false));

app.use(requestLogger());
app.use(securityHeaders());
app.use(globalLimiter);
app.use(corsMiddleware());
applyBodyParsers(app);

app.get('/health', (req, res) => res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() }));

// ─── Public Redirect Route ────────────────────────────────────
app.use('/r', redirectRoutes);

// ─── API Routes ───────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/urls', urlRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/public', publicRoutes);

app.use(apiNotFound);

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else app.use(notFound);

app.use(errorHandler);

export default app;
