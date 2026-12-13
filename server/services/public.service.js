import Url from '../models/Url.model.js';
import DailyStat from '../models/DailyStat.model.js';
import { LruCache } from '../utils/lruCache.js';
import { decodeStatKey } from '../utils/statKeys.js';
import { toDay } from '../utils/visitorHash.js';
import { clicksPerDay } from './analytics.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// Every landing page view asks for this, so each instance reuses one result for a minute
const overviewCache = new LruCache({ maxEntries: 1, ttlMs: Number(process.env.OVERVIEW_CACHE_TTL_MS) || 60 * 1000 });

// The most-clicked key of one breakdown over the last 30 days
const topKey = async (field, since) => {
  const [first] = await DailyStat.aggregate([
    { $match: { day: { $gte: since } } },
    { $project: { entries: { $objectToArray: `$${field}` } } },
    { $unwind: '$entries' },
    { $group: { _id: '$entries.k', count: { $sum: '$entries.v' } } },
    { $sort: { count: -1 } },
    { $limit: 1 },
  ]);
  return first ? decodeStatKey(first._id) : null;
};

export const getPublicOverviewService = async () => {
  const cached = overviewCache.get('overview');
  if (cached.hit) return cached.value;

  const now = Date.now();
  const since14 = toDay(new Date(now - 13 * DAY_MS));
  const since7 = toDay(new Date(now - 6 * DAY_MS));
  const since30 = toDay(new Date(now - 29 * DAY_MS));

  const [totalUrls, activeLinks, totalClicksAgg, recentDays, topReferrer, topCountry] = await Promise.all([
    Url.countDocuments(),
    Url.countDocuments({ isActive: true }),
    Url.aggregate([{ $group: { _id: null, total: { $sum: '$totalClicks' } } }]),
    DailyStat.aggregate([
      { $match: { day: { $gte: since14 } } },
      { $group: { _id: '$day', clicks: { $sum: '$clicks' } } },
    ]),
    topKey('referrers', since30),
    topKey('countries', since30),
  ]);

  const clicksByDay = clicksPerDay(recentDays.map((d) => ({ day: d._id, clicks: d.clicks })), 14, now);

  const overview = {
    totalUrls,
    activeLinks,
    totalClicks: totalClicksAgg[0]?.total || 0,
    clicksLast7Days: clicksByDay.filter((d) => d.date >= since7).reduce((sum, d) => sum + d.clicks, 0),
    topReferrer: topReferrer || 'Direct',
    topCountry: topCountry || 'Unknown',
    clicksByDay,
  };

  overviewCache.set('overview', overview);
  return overview;
};
