import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import Url from '../models/Url.model.js';
import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import DailyVisitor from '../models/DailyVisitor.model.js';
import LinkStat from '../models/LinkStat.model.js';
import { writeClicks, recordClick, flushClicks } from '../services/click.service.js';

const makeLink = () => Url.create({ userId: new mongoose.Types.ObjectId(), originalUrl: 'https://example.com', shortCode: `c${Math.random().toString(36).slice(2, 9)}` });

const event = (urlId, overrides = {}) => ({
  urlId,
  browser: 'Chrome',
  os: 'Android',
  device: 'Mobile',
  country: 'IN',
  referrer: 'https://news.example.com/a',
  source: 'news.example.com',
  timestamp: new Date('2026-12-13T10:00:00Z'),
  day: '2026-12-13',
  visitorHash: 'v1',
  ...overrides,
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  delete process.env.VERCEL;
});

describe('writeClicks', () => {
  it('does nothing for an empty batch', async () => {
    const spy = vi.spyOn(Analytics, 'insertMany');
    await writeClicks([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('writes raw clicks, counters, daily and all-time stats, with dotted keys kept apart', async () => {
    const link = await makeLink();
    await writeClicks([
      event(link._id),
      event(link._id, { visitorHash: 'v2', timestamp: new Date('2026-12-13T12:00:00Z') }),
      event(link._id, { day: '2026-12-12', visitorHash: 'v1', timestamp: new Date('2026-12-12T09:00:00Z') }),
    ]);

    const url = await Url.findById(link._id).lean();
    expect(url.totalClicks).toBe(3);
    expect(url.lastVisitedAt.toISOString()).toBe('2026-12-13T12:00:00.000Z');
    expect(await Analytics.countDocuments({ urlId: link._id })).toBe(3);

    const days = await DailyStat.find({ urlId: link._id }).sort({ day: 1 }).lean();
    expect(days.map((d) => [d.day, d.clicks, d.uniqueVisitors])).toEqual([
      ['2026-12-12', 1, 1],
      ['2026-12-13', 2, 2],
    ]);
    expect(Object.keys(days[1].referrers)).toEqual(['news．example．com']);

    const lifetime = await LinkStat.findOne({ urlId: link._id }).lean();
    expect(lifetime).toMatchObject({ clicks: 3, uniqueVisitors: 3, browsers: { Chrome: 3 }, referrers: { 'news．example．com': 3 } });
  });

  it('skips the counter for clicks that a click limit already counted', async () => {
    const link = await makeLink();
    await writeClicks([event(link._id, { counted: true })]);
    const url = await Url.findById(link._id).lean();
    expect(url.totalClicks).toBe(0);
    expect(url.lastVisitedAt).toBeTruthy();
  });

  it('counts only new visitors when some markers already exist', async () => {
    const link = await makeLink();
    await writeClicks([event(link._id, { visitorHash: 'seen' })]);
    await writeClicks([event(link._id, { visitorHash: 'seen' }), event(link._id, { visitorHash: 'new' })]);

    const [day] = await DailyStat.find({ urlId: link._id }).lean();
    expect(day.clicks).toBe(3);
    expect(day.uniqueVisitors).toBe(2);
  });

  it('rethrows a visitor insert error that is not a duplicate', async () => {
    const link = await makeLink();
    vi.spyOn(DailyVisitor.collection, 'insertMany').mockRejectedValue(Object.assign(new Error('disk full'), { code: 1 }));
    await expect(writeClicks([event(link._id)])).rejects.toThrow('disk full');
  });

  it('sends one marker per visitor in a batch, and none for a visitor this worker has marked', async () => {
    const link = await makeLink();
    const insert = vi.spyOn(DailyVisitor.collection, 'insertMany');

    await writeClicks([event(link._id), event(link._id), event(link._id), event(link._id, { visitorHash: 'v2' })]);
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0][0].map((m) => m.hash)).toEqual(['v1', 'v2']);

    await writeClicks([event(link._id), event(link._id, { visitorHash: 'v2' })]);
    expect(insert).toHaveBeenCalledTimes(1);

    const [day] = await DailyStat.find({ urlId: link._id }).lean();
    expect(day.clicks).toBe(6);
    expect(day.uniqueVisitors).toBe(2);
  });

  it('tries a visitor again after its marker write failed', async () => {
    const link = await makeLink();
    vi.spyOn(DailyVisitor.collection, 'insertMany').mockRejectedValueOnce(Object.assign(new Error('timeout'), { code: 1 }));
    await expect(writeClicks([event(link._id, { visitorHash: 'retry' })])).rejects.toThrow('timeout');

    await writeClicks([event(link._id, { visitorHash: 'retry' })]);
    const [day] = await DailyStat.find({ urlId: link._id }).lean();
    expect(day.uniqueVisitors).toBe(1);
  });
});

describe('recordClick and flushClicks', () => {
  it('writes a batch once the flush interval passes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const link = await makeLink();
    recordClick(event(link._id));
    recordClick(event(link._id, { visitorHash: 'v2' }));
    expect(await Analytics.countDocuments()).toBe(0);

    await vi.advanceTimersByTimeAsync(1000);
    await flushClicks();
    expect(await Analytics.countDocuments()).toBe(2);
  });

  it('returns the pending write when nothing is buffered', async () => {
    await expect(flushClicks()).resolves.toBeUndefined();
  });

  it('logs a failed batch instead of throwing', async () => {
    const link = await makeLink();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Analytics, 'insertMany').mockRejectedValue(new Error('write failed'));
    recordClick(event(link._id));
    await flushClicks();
    expect(error).toHaveBeenCalledWith('Click write error:', 'write failed');
  });

  it('writes straight away on Vercel', async () => {
    process.env.VERCEL = '1';
    const link = await makeLink();
    recordClick(event(link._id));
    await vi.waitFor(async () => expect(await Analytics.countDocuments({ urlId: link._id })).toBe(1));
  });

  it('logs a failed write on Vercel instead of throwing', async () => {
    process.env.VERCEL = '1';
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Analytics, 'insertMany').mockRejectedValue(new Error('vercel write failed'));
    recordClick(event(new mongoose.Types.ObjectId()));
    await vi.waitFor(() => expect(error).toHaveBeenCalledWith('Click write error:', 'vercel write failed'));
  });
});
