import bcrypt from 'bcryptjs';
import Url from '../models/Url.model.js';
import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import DailyVisitor from '../models/DailyVisitor.model.js';
import LinkStat from '../models/LinkStat.model.js';
import { AppError } from '../middleware/error.middleware.js';
import { generateShortCode } from '../utils/generateShortCode.js';
import { isValidUrl, normalizeUrl, isValidAlias, escapeRegex } from '../utils/validateUrl.js';
import { toDay } from '../utils/visitorHash.js';
import { forgetLink } from './redirect.service.js';
import { clicksPerDay } from './analytics.service.js';

const MAX_CLICK_LIMIT = 1_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVITY_DAYS = 14;

const parseMaxClicks = (maxClicks) => {
  if (maxClicks === null || maxClicks === undefined || maxClicks === '') return null;
  const value = Number(maxClicks);
  if (!Number.isInteger(value) || value < 1 || value > MAX_CLICK_LIMIT) {
    throw new AppError('Click limit must be a whole number from 1 to 1,000,000,000.', 400);
  }
  return value;
};

// bcrypt only reads the first 72 bytes of a password
const hashLinkPassword = async (password) => {
  if (typeof password !== 'string' || password.length < 4 || password.length > 72) {
    throw new AppError('Link password must be 4 to 72 characters.', 400);
  }
  return bcrypt.hash(password, 12);
};

export const createUrlService = async ({ originalUrl, customAlias, expiresAt, maxClicks, password }, userId) => {
  // Normalize and validate URL
  const normalized = normalizeUrl(originalUrl);
  if (!isValidUrl(normalized)) throw new AppError('Invalid URL. Must be a valid http or https URL.', 400);

  // Validate alias
  if (customAlias && !isValidAlias(customAlias)) {
    throw new AppError('Alias must be 3–30 characters: letters, numbers, hyphens, underscores only.', 400);
  }

  // Check alias uniqueness
  if (customAlias) {
    const existing = await Url.findOne({ shortCode: customAlias });
    if (existing) throw new AppError('This alias is already taken. Please choose another.', 409);
  }

  // Validate expiry date
  if (expiresAt && new Date(expiresAt) <= new Date()) {
    throw new AppError('Expiration date must be in the future.', 400);
  }

  const clickLimit = parseMaxClicks(maxClicks);
  const passwordHash = password ? await hashLinkPassword(password) : null;

  // Generate unique short code
  let shortCode = customAlias || generateShortCode();
  if (!customAlias) {
    // Ensure uniqueness (collision avoidance)
    let attempts = 0;
    while (await Url.findOne({ shortCode })) {
      shortCode = generateShortCode();
      if (++attempts > 10) throw new AppError('Could not generate unique code. Try again.', 500);
    }
  }

  const url = await Url.create({
    userId,
    originalUrl: normalized,
    shortCode,
    customAlias: customAlias || null,
    expiresAt: expiresAt || null,
    maxClicks: clickLimit,
    isProtected: Boolean(passwordHash),
    passwordHash,
  });

  // The code may be cached as missing from an earlier visit
  await forgetLink(shortCode);
  return url;
};

export const getUrlsService = async (userId, { page = 1, limit = 10, search = '' }) => {
  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 10));
  const skip = (pageNum - 1) * limitNum;

  const query = { userId };
  if (search) {
    const pattern = escapeRegex(search);
    query.$or = [
      { originalUrl: { $regex: pattern, $options: 'i' } },
      { shortCode: { $regex: pattern, $options: 'i' } },
      { customAlias: { $regex: pattern, $options: 'i' } },
    ];
  }

  const [urls, total] = await Promise.all([
    Url.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Url.countDocuments(query),
  ]);

  // One query for the whole page's last 14 days, read through the (urlId, day) index
  const now = Date.now();
  const days = await DailyStat.find({
    urlId: { $in: urls.map((u) => u._id) },
    day: { $gte: toDay(new Date(now - (ACTIVITY_DAYS - 1) * DAY_MS)) },
  })
    .select('urlId day clicks')
    .lean();

  const daysByLink = new Map();
  for (const day of days) {
    const key = String(day.urlId);
    daysByLink.set(key, [...(daysByLink.get(key) || []), day]);
  }

  return {
    urls: urls.map((u) => ({
      ...u,
      clicksLast14Days: clicksPerDay(daysByLink.get(String(u._id)) || [], ACTIVITY_DAYS, now).map((d) => d.clicks),
    })),
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      pages: Math.ceil(total / limitNum),
    },
  };
};

export const getUrlByIdService = async (id, userId) => {
  const url = await Url.findOne({ _id: id, userId });
  if (!url) throw new AppError('URL not found', 404);
  return url;
};

export const updateUrlService = async (id, userId, updates) => {
  const url = await Url.findOne({ _id: id, userId });
  if (!url) throw new AppError('URL not found', 404);

  const previousCode = url.shortCode;
  const { originalUrl, customAlias, expiresAt, isActive, maxClicks, password } = updates;

  if (originalUrl !== undefined) {
    const normalized = normalizeUrl(originalUrl);
    if (!isValidUrl(normalized)) throw new AppError('Invalid URL format.', 400);
    url.originalUrl = normalized;
  }

  if (customAlias !== undefined) {
    if (customAlias && !isValidAlias(customAlias)) {
      throw new AppError('Invalid alias format.', 400);
    }
    if (customAlias && customAlias !== url.shortCode) {
      const conflict = await Url.findOne({ shortCode: customAlias });
      if (conflict) throw new AppError('Alias already taken.', 409);
      url.shortCode = customAlias;
      url.customAlias = customAlias;
    }
  }

  if (expiresAt !== undefined) {
    if (expiresAt && new Date(expiresAt) <= new Date()) {
      throw new AppError('Expiration date must be in the future.', 400);
    }
    url.expiresAt = expiresAt || null;
  }

  if (isActive !== undefined) url.isActive = isActive;
  if (maxClicks !== undefined) url.maxClicks = parseMaxClicks(maxClicks);

  // A string sets a new password, and null removes it
  if (password !== undefined) {
    url.passwordHash = password === null ? null : await hashLinkPassword(password);
    url.isProtected = password !== null;
  }

  await url.save();
  await Promise.all([forgetLink(previousCode), forgetLink(url.shortCode)]);
  return url;
};

/**
 * Deletes links and everything recorded about them.
 * @param {object[]} urls Url documents with _id and shortCode
 */
export const deleteLinksData = async (urls) => {
  const ids = urls.map((u) => u._id);
  await Promise.all([
    Analytics.deleteMany({ urlId: { $in: ids } }),
    DailyStat.deleteMany({ urlId: { $in: ids } }),
    DailyVisitor.deleteMany({ urlId: { $in: ids } }),
    LinkStat.deleteMany({ urlId: { $in: ids } }),
    Url.deleteMany({ _id: { $in: ids } }),
  ]);
  await Promise.all(urls.map((u) => forgetLink(u.shortCode)));
};

export const deleteUrlService = async (id, userId) => {
  const url = await Url.findOne({ _id: id, userId }).select('_id shortCode');
  if (!url) throw new AppError('URL not found', 404);
  await deleteLinksData([url]);
  return url;
};

export const toggleUrlService = async (id, userId) => {
  const url = await Url.findOne({ _id: id, userId });
  if (!url) throw new AppError('URL not found', 404);
  url.isActive = !url.isActive;
  await url.save();
  await forgetLink(url.shortCode);
  return url;
};
