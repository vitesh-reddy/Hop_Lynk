import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import LinkStat from '../models/LinkStat.model.js';
import { backfillDailyStats } from '../scripts/backfillDailyStats.js';

describe('backfillDailyStats', () => {
  it('builds daily and all-time stats from old raw clicks and gives the same result when run again', async () => {
    const urlId = new mongoose.Types.ObjectId();
    await Analytics.create([
      { urlId, browser: 'Chrome', os: 'iOS', device: 'Mobile', country: 'US', referrer: 'https://l.instagram.com/x', timestamp: new Date('2026-12-01T10:00:00Z') },
      { urlId, browser: 'Chrome', os: 'Android', device: 'Mobile', country: 'IN', referrer: 'Direct', timestamp: new Date('2026-12-01T11:00:00Z') },
      { urlId, browser: 'Safari', os: 'Mac OS', device: 'Desktop', country: 'US', referrer: 'https://news.example.com/a', timestamp: new Date('2026-12-02T09:00:00Z') },
    ]);

    expect(await backfillDailyStats()).toEqual({ days: 2, links: 1 });
    expect(await backfillDailyStats()).toEqual({ days: 2, links: 1 });

    const days = await DailyStat.find({ urlId }).sort({ day: 1 }).lean();
    expect(days.map((d) => [d.day, d.clicks, d.uniqueVisitors])).toEqual([['2026-12-01', 2, 0], ['2026-12-02', 1, 0]]);
    expect(days[0].browsers).toEqual({ Chrome: 2 });
    expect(days[0].referrers).toEqual({ Instagram: 1, Direct: 1 });
    expect(days[1].referrers).toEqual({ 'news．example．com': 1 });

    const lifetime = await LinkStat.findOne({ urlId }).lean();
    expect(lifetime).toMatchObject({ clicks: 3, uniqueVisitors: 0, browsers: { Chrome: 2, Safari: 1 }, countries: { US: 2, IN: 1 } });
    expect(await LinkStat.countDocuments({ urlId })).toBe(1);
  });

  it('writes nothing when there are no clicks', async () => {
    expect(await backfillDailyStats()).toEqual({ days: 0, links: 0 });
    expect(await LinkStat.countDocuments()).toBe(0);
  });

  it('counts days whose raw clicks are gone in the all-time stats', async () => {
    const urlId = new mongoose.Types.ObjectId();
    await DailyStat.create({ urlId, day: '2025-01-01', clicks: 5, uniqueVisitors: 4, browsers: { Firefox: 5 }, countries: { DE: 5 } });
    await Analytics.create({ urlId, browser: 'Chrome', os: 'iOS', device: 'Mobile', country: 'US', referrer: 'Direct', timestamp: new Date('2026-12-01T10:00:00Z') });

    await backfillDailyStats();
    await backfillDailyStats();

    expect(await DailyStat.findOne({ urlId, day: '2025-01-01' }).lean()).toMatchObject({ clicks: 5, uniqueVisitors: 4 });
    const lifetime = await LinkStat.findOne({ urlId }).lean();
    expect(lifetime).toMatchObject({ clicks: 6, uniqueVisitors: 4, browsers: { Firefox: 5, Chrome: 1 }, countries: { DE: 5, US: 1 } });
  });
});
