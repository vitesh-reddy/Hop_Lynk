import 'dotenv/config';
import mongoose from 'mongoose';
import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import LinkStat from '../models/LinkStat.model.js';
import { encodeStatKey } from '../utils/statKeys.js';
import { groupReferrer } from '../utils/referrer.js';

/*
 * Builds the daily and all-time stats from raw clicks recorded before those
 * stats existed. Run it once after deploying, before turning on
 * CLICK_RETENTION_DAYS:
 *
 *   MONGO_URI=... node scripts/backfillDailyStats.js
 *
 * It sets each day's numbers from the raw clicks, and each link's all-time
 * numbers from all its days, so running it twice gives the same result. Days
 * whose raw clicks CLICK_RETENTION_DAYS has removed keep their numbers and
 * still count in the all-time stats. Daily unique visitors are left as they
 * are, which is 0 for clicks recorded before, because the old code never kept
 * anything to tell visitors apart.
 */

const BREAKDOWNS = [
  ['browsers', '$browser'],
  ['os', '$os'],
  ['devices', '$device'],
  ['countries', '$country'],
  ['referrers', '$referrer'],
];

export const backfillDailyStats = async () => {
  const days = new Map();

  for (const [field, path] of BREAKDOWNS) {
    const groups = await Analytics.aggregate([
      {
        $group: {
          _id: { urlId: '$urlId', day: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }, key: path },
          count: { $sum: 1 },
        },
      },
    ]).allowDiskUse(true);

    for (const { _id, count } of groups) {
      const dayKey = `${_id.urlId}|${_id.day}`;
      const day = days.get(dayKey) || { urlId: _id.urlId, day: _id.day, clicks: 0, browsers: {}, os: {}, devices: {}, countries: {}, referrers: {} };
      // Old clicks have no grouped source, so group their raw referrer now
      const label = field === 'referrers' ? groupReferrer(_id.key) : _id.key;
      const key = encodeStatKey(label);
      day[field][key] = (day[field][key] || 0) + count;
      if (field === 'browsers') day.clicks += count;
      days.set(dayKey, day);
    }
  }

  const writeAll = async (Model, writes) => {
    for (let i = 0; i < writes.length; i += 1000) {
      await Model.bulkWrite(writes.slice(i, i + 1000), { ordered: false });
    }
  };
  await writeAll(DailyStat, [...days.values()].map(({ urlId, day, ...counts }) => ({
    updateOne: { filter: { urlId, day }, update: { $set: counts }, upsert: true },
  })));

  // Each link's all-time totals are the sum of every daily stats document it
  // has, read back so days without raw clicks count too
  const links = new Map();
  for await (const { urlId, clicks, uniqueVisitors, ...counts } of DailyStat.find().lean().cursor()) {
    const link = links.get(String(urlId)) || { urlId, clicks: 0, uniqueVisitors: 0, browsers: {}, os: {}, devices: {}, countries: {}, referrers: {} };
    link.clicks += clicks;
    link.uniqueVisitors += uniqueVisitors;
    for (const [field] of BREAKDOWNS) {
      for (const [key, count] of Object.entries(counts[field])) link[field][key] = (link[field][key] || 0) + count;
    }
    links.set(String(urlId), link);
  }
  await writeAll(LinkStat, [...links.values()].map(({ urlId, ...counts }) => ({
    updateOne: { filter: { urlId }, update: { $set: counts }, upsert: true },
  })));
  return { days: days.size, links: links.size };
};

if (import.meta.url === `file://${process.argv[1]}`) {
  await mongoose.connect(process.env.MONGO_URI);
  const { days, links } = await backfillDailyStats();
  console.log(`Wrote daily stats for ${days} link-days and all-time stats for ${links} links`);
  await mongoose.disconnect();
}
