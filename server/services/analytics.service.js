import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import LinkStat from '../models/LinkStat.model.js';
import Url from '../models/Url.model.js';
import { AppError } from '../middleware/error.middleware.js';
import { decodeStatKey } from '../utils/statKeys.js';
import { toDay } from '../utils/visitorHash.js';
import { csvRow } from '../utils/csv.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const BREAKDOWNS = ['browsers', 'os', 'devices', 'countries', 'referrers'];

/**
 * Adds up the count maps of stats documents, and decodes their keys.
 * @param {object[]} stats LinkStat documents read with lean()
 * @returns {Record<string, Record<string, number>>}
 */
const sumBreakdowns = (stats) => {
  const totals = Object.fromEntries(BREAKDOWNS.map((name) => [name, {}]));
  for (const doc of stats) {
    for (const name of BREAKDOWNS) {
      for (const [key, count] of Object.entries(doc[name] || {})) {
        const label = decodeStatKey(key);
        totals[name][label] = (totals[name][label] || 0) + count;
      }
    }
  }
  return totals;
};

// Normalize count maps to the { name, value } shape the charts use
const top = (counts, limit = Infinity) =>
  Object.entries(counts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);

/**
 * Clicks per day for the last `count` days, with a zero for days without clicks.
 * @param {object[]} days DailyStat documents
 * @param {number} count
 * @param {number} [now]
 */
export const clicksPerDay = (days, count, now = Date.now()) => {
  const byDay = new Map(days.map((d) => [d.day, d.clicks]));
  return Array.from({ length: count }, (_, i) => {
    const date = toDay(new Date(now - (count - 1 - i) * DAY_MS));
    return { date, clicks: byDay.get(date) || 0 };
  });
};

export const getAnalyticsService = async (urlId, userId) => {
  // Verify ownership
  const url = await Url.findOne({ _id: urlId, userId });
  if (!url) throw new AppError('URL not found', 404);

  // One all-time document for the breakdowns, and only the last 30 daily
  // documents for clicks per day, however old the link is or however many
  // clicks it has
  const since = toDay(new Date(Date.now() - 29 * DAY_MS));
  const [lifetime, days, recent] = await Promise.all([
    LinkStat.findOne({ urlId: url._id }).lean(),
    DailyStat.find({ urlId: url._id, day: { $gte: since } }).select('day clicks').lean(),
    Analytics.find({ urlId: url._id })
      .sort({ timestamp: -1 })
      .limit(10)
      .lean(),
  ]);

  const totals = sumBreakdowns(lifetime ? [lifetime] : []);
  const uniqueVisitors = lifetime?.uniqueVisitors || 0;
  const uniqueCountries = Object.keys(totals.countries).filter((c) => c !== 'Unknown').length;

  return {
    url,
    stats: {
      totalClicks: url.totalClicks,
      uniqueVisitors,
      uniqueCountries,
      lastVisitedAt: url.lastVisitedAt,
    },
    charts: {
      byBrowser: top(totals.browsers, 10),
      byOS: top(totals.os, 10),
      byDevice: top(totals.devices),
      byCountry: top(totals.countries, 15),
      byReferrer: top(totals.referrers, 10),
      clicksByDay: clicksPerDay(days, 30),
    },
    recent,
  };
};

/**
 * Streams every stored click of one link as CSV, newest first.
 * @param {string} urlId
 * @param {string} userId
 * @param {import('express').Response} res
 */
export const streamClicksCsvService = async (urlId, userId, res) => {
  const url = await Url.findOne({ _id: urlId, userId }).select('shortCode').lean();
  if (!url) throw new AppError('URL not found', 404);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="clicks-${url.shortCode}.csv"`);
  res.write(`${csvRow(['timestamp', 'browser', 'os', 'device', 'country', 'source', 'referrer'])}\n`);

  const cursor = Analytics.find({ urlId: url._id }).sort({ timestamp: -1 }).lean().cursor();
  for await (const click of cursor) {
    const line = `${csvRow([click.timestamp, click.browser, click.os, click.device, click.country, click.source, click.referrer])}\n`;
    // Respect backpressure so a large export doesn't fill memory
    if (!res.write(line)) await new Promise((resolve) => res.once('drain', resolve));
  }
  res.end();
};
