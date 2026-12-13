import bcrypt from 'bcryptjs';
import Url from '../models/Url.model.js';
import { AppError } from '../middleware/error.middleware.js';
import { LruCache } from '../utils/lruCache.js';
import { getRedis, REDIS_PREFIX } from '../config/redis.js';

// Two cache levels sit in front of MongoDB. Each API instance keeps hot links
// in memory, and Redis, when configured, shares them between instances.
// A change made through one instance reaches the others within the memory TTL.
const cache = new LruCache({
  maxEntries: Number(process.env.REDIRECT_CACHE_SIZE) || 10000,
  ttlMs: Number(process.env.REDIRECT_CACHE_TTL_MS) || 30 * 1000,
});
const REDIS_TTL_SECONDS = Number(process.env.REDIS_CACHE_TTL_SECONDS) || 60 * 60;

const LINK_FIELDS = 'originalUrl isActive expiresAt maxClicks isProtected';
const redisKey = (shortCode) => `${REDIS_PREFIX}link:${shortCode}`;

const readShared = async (shortCode) => {
  const redis = getRedis();
  if (!redis) return undefined;
  try {
    const raw = await redis.get(redisKey(shortCode));
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
};

const writeShared = (shortCode, link) => {
  const redis = getRedis();
  if (!redis) return;
  redis.set(redisKey(shortCode), JSON.stringify(link), 'EX', REDIS_TTL_SECONDS).catch(() => {});
};

// Lookups already on their way to Redis or MongoDB, by short code
const inFlight = new Map();

const loadLink = async (shortCode) => {
  const shared = await readShared(shortCode);
  if (shared) {
    cache.set(shortCode, shared);
    return shared;
  }

  const doc = await Url.findOne({ shortCode }).select(LINK_FIELDS).lean();
  const link = doc
    ? {
        id: String(doc._id),
        originalUrl: doc.originalUrl,
        isActive: doc.isActive,
        expiresAt: doc.expiresAt ? new Date(doc.expiresAt).getTime() : null,
        maxClicks: doc.maxClicks || null,
        isProtected: Boolean(doc.isProtected),
      }
    : null;

  cache.set(shortCode, link);
  if (link) writeShared(shortCode, link);
  return link;
};

/**
 * Looks a short code up in memory, then Redis, then MongoDB. Missing codes are
 * cached in memory only, so requests for random codes reach MongoDB once per
 * instance per TTL and never spend Redis commands. Concurrent misses for one
 * code share a single lookup, so a burst on a cold link sends one query.
 * @param {string} shortCode
 * @returns {Promise<object|null>}
 */
export const findLink = async (shortCode) => {
  const cached = cache.get(shortCode);
  if (cached.hit) return cached.value;

  if (!inFlight.has(shortCode)) {
    inFlight.set(shortCode, loadLink(shortCode).finally(() => inFlight.delete(shortCode)));
  }
  return inFlight.get(shortCode);
};

/**
 * Drops a short code from this instance's memory and from Redis after the link changes.
 * @param {string} shortCode
 */
export const forgetLink = async (shortCode) => {
  cache.delete(shortCode);
  const redis = getRedis();
  if (!redis) return;
  await redis.del(redisKey(shortCode)).catch(() => {});
};

export const clearLinkCache = () => cache.clear();

const isClosed = (link, now) => !link.isActive || (link.expiresAt !== null && now > link.expiresAt);

/**
 * Counts a click on a click-limited link with one conditional update, so two
 * visitors can never both get the last click.
 * @param {string} id
 * @returns {Promise<boolean>} false when the limit was already reached
 */
export const claimLimitedClick = async (id) => {
  const result = await Url.updateOne(
    { _id: id, $expr: { $lt: ['$totalClicks', '$maxClicks'] } },
    { $inc: { totalClicks: 1 } }
  );
  return result.modifiedCount === 1;
};

/**
 * Decides where a visit to a short link goes.
 * @param {string} shortCode
 * @param {number} [now]
 * @returns {Promise<{ outcome: 'redirect'|'not-found'|'expired'|'locked', link?: object, counted?: boolean }>}
 */
export const resolveRedirect = async (shortCode, now = Date.now()) => {
  const link = await findLink(shortCode);
  if (!link) return { outcome: 'not-found' };
  if (isClosed(link, now)) return { outcome: 'expired', link };
  if (link.isProtected) return { outcome: 'locked', link };

  if (link.maxClicks) {
    const claimed = await claimLimitedClick(link.id);
    return claimed ? { outcome: 'redirect', link, counted: true } : { outcome: 'expired', link };
  }

  return { outcome: 'redirect', link };
};

/**
 * Checks a password-protected link's password.
 * @param {string} shortCode
 * @param {string} password
 * @param {number} [now]
 * @returns {Promise<{ link: object, counted: boolean }>}
 */
export const unlockLink = async (shortCode, password, now = Date.now()) => {
  const link = await findLink(shortCode);
  if (!link) throw new AppError('Link not found', 404);
  if (isClosed(link, now)) throw new AppError('This link has expired', 410);

  if (link.isProtected) {
    const doc = await Url.findById(link.id).select('+passwordHash').lean();
    const matches = doc?.passwordHash && (await bcrypt.compare(String(password || ''), doc.passwordHash));
    if (!matches) throw new AppError('Wrong password', 401);
  }

  if (link.maxClicks) {
    const claimed = await claimLimitedClick(link.id);
    if (!claimed) throw new AppError('This link has expired', 410);
    return { link, counted: true };
  }

  return { link, counted: false };
};
