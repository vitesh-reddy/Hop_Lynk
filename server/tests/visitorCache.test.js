import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

// Set before the click service is imported, which reads it once
process.env.VISITOR_CACHE_SIZE = '1';

describe('a full visitor cache', () => {
  it('checks an evicted visitor against the database again, and still counts them once', async () => {
    const { default: DailyStat } = await import('../models/DailyStat.model.js');
    const { default: DailyVisitor } = await import('../models/DailyVisitor.model.js');
    const { writeClicks } = await import('../services/click.service.js');
    const urlId = new mongoose.Types.ObjectId();
    const click = (visitorHash) => ({
      urlId, browser: 'Chrome', os: 'iOS', device: 'Mobile', country: 'US', referrer: 'Direct', source: 'Direct',
      timestamp: new Date('2026-12-13T10:00:00Z'), day: '2026-12-13', visitorHash,
    });
    const insert = vi.spyOn(DailyVisitor.collection, 'insertMany');

    await writeClicks([click('a')]);
    await writeClicks([click('b')]); // evicts a
    await writeClicks([click('a')]);

    expect(insert).toHaveBeenCalledTimes(3);
    const [day] = await DailyStat.find({ urlId }).lean();
    expect(day.clicks).toBe(3);
    expect(day.uniqueVisitors).toBe(2);
  });
});
