import { EventEmitter } from 'events';
import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import Url from '../models/Url.model.js';
import DailyStat from '../models/DailyStat.model.js';
import LinkStat from '../models/LinkStat.model.js';
import Analytics from '../models/Analytics.model.js';
import { getAnalyticsService, streamClicksCsvService } from '../services/analytics.service.js';
import { hashVisitor } from '../utils/visitorHash.js';
import { flushClicks } from '../services/click.service.js';
import { signedInAgent, createLink, app, request } from './helpers.js';

describe('edge cases', () => {
  it('reads all-time stats that lack some counters', async () => {
    const userId = new mongoose.Types.ObjectId();
    const url = await Url.create({ userId, originalUrl: 'https://example.com', shortCode: 'partial' });
    await LinkStat.collection.insertOne({ urlId: url._id, clicks: 2 });

    const { stats, charts } = await getAnalyticsService(url._id, userId);
    expect(stats.uniqueVisitors).toBe(0);
    expect(charts.byBrowser).toEqual([]);
  });

  it('shows empty breakdowns for a link with no all-time stats yet', async () => {
    const userId = new mongoose.Types.ObjectId();
    const url = await Url.create({ userId, originalUrl: 'https://example.com', shortCode: 'nostats' });
    await DailyStat.collection.insertOne({ urlId: url._id, day: new Date().toISOString().slice(0, 10), clicks: 4 });

    const { stats, charts } = await getAnalyticsService(url._id, userId);
    expect(stats.uniqueVisitors).toBe(0);
    expect(charts.byCountry).toEqual([]);
    expect(charts.clicksByDay.at(-1).clicks).toBe(4);
  });

  it('waits for the response to drain while streaming a large export', async () => {
    const userId = new mongoose.Types.ObjectId();
    const url = await Url.create({ userId, originalUrl: 'https://example.com', shortCode: 'drain' });
    await Analytics.create({ urlId: url._id });

    const res = Object.assign(new EventEmitter(), { setHeader: vi.fn(), end: vi.fn(), chunks: [] });
    let writes = 0;
    res.write = (chunk) => {
      res.chunks.push(chunk);
      writes += 1;
      if (writes === 2) {
        setImmediate(() => res.emit('drain'));
        return false;
      }
      return true;
    };

    await streamClicksCsvService(url._id, userId, res);
    expect(res.chunks).toHaveLength(2);
    expect(res.end).toHaveBeenCalled();
  });

  it('ignores a made-up X-Forwarded-For when no proxy is trusted', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'geo' });
    await request(app).get('/r/geo').set('X-Forwarded-For', '8.8.8.8').redirects(0);
    await flushClicks();
    expect((await Analytics.findOne({ urlId: link._id }).lean()).country).toBe('Unknown');
  });

  it('answers 500 when the database fails during a redirect', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Url, 'findOne').mockImplementationOnce(() => ({ select: () => ({ lean: () => Promise.reject(new Error('db down')) }) }));
    expect((await request(app).get('/r/db-down').redirects(0)).status).toBe(500);
    error.mockRestore();
  });

  it('answers 401 when deleting an account without a password, and pages with a bad limit', async () => {
    const { agent } = await signedInAgent();
    expect((await agent.delete('/api/auth/me')).status).toBe(401);
    expect((await agent.get('/api/urls').query({ limit: 'x' })).body.pagination.limit).toBe(10);
  });

  it('still hashes visitors when JWT_SECRET is unset', () => {
    const secret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    expect(hashVisitor({ ip: '1', userAgent: 'a', day: '2026-12-13' })).toHaveLength(32);
    process.env.JWT_SECRET = secret;
  });
});
