import rateLimit from 'express-rate-limit';

// Limits are per IP and per API instance. They can be raised through the
// environment, for example for a load test.
const limit = (name, fallback) => Number(process.env[name]) || fallback;

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: limit('RATE_LIMIT_MAX', 200),
  standardHeaders: true,
  legacyHeaders: false,
  // Short links have their own, higher limit below
  skip: (req) => req.path.startsWith('/r/'),
  message: { success: false, message: 'Too many requests, please try again later.' },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limit('AUTH_RATE_LIMIT_MAX', 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many auth attempts, please try again later.' },
});

export const redirectLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: limit('REDIRECT_RATE_LIMIT_MAX', 300),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

export const unlockLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: limit('UNLOCK_RATE_LIMIT_MAX', 10),
  standardHeaders: true,
  legacyHeaders: false,
  // Counted per link, so guessing one link's password doesn't lock out others
  keyGenerator: (req) => `${req.ip}|${req.params.shortCode}`,
  message: { success: false, message: 'Too many password attempts, please try again later.' },
});
