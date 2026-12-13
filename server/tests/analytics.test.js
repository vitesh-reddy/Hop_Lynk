import { describe, expect, it } from 'vitest';
import { flushClicks, writeClicks } from '../services/click.service.js';
import { toDay } from '../utils/visitorHash.js';
import { clicksPerDay } from '../services/analytics.service.js';
import { signedInAgent, createLink, app, request } from './helpers.js';

const visit = (code, headers) => request(app).get(`/r/${code}`).set(headers).redirects(0);

describe('GET /api/analytics/:urlId', () => {
  it('builds stats and charts from the daily stats', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'stats' });

    await visit('stats', { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36', referer: 'https://t.co/x' });
    await visit('stats', { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36', referer: 'https://t.co/y' });
    await visit('stats', { 'user-agent': 'other-agent' });
    await flushClicks();

    const res = await agent.get(`/api/analytics/${link._id}`);
    expect(res.status).toBe(200);
    const { stats, charts, recent } = res.body.data;
    expect(stats).toMatchObject({ totalClicks: 3, uniqueVisitors: 2, uniqueCountries: 0 });
    expect(charts.byReferrer).toEqual([{ name: 'X', value: 2 }, { name: 'Direct', value: 1 }]);
    expect(charts.byBrowser[0]).toEqual({ name: 'Chrome', value: 2 });
    expect(charts.clicksByDay).toHaveLength(30);
    expect(charts.clicksByDay.at(-1).clicks).toBe(3);
    expect(recent).toHaveLength(3);
    expect(recent[0].source).toBeDefined();
  });

  it("answers 404 for another user's link", async () => {
    const owner = await signedInAgent();
    const stranger = await signedInAgent();
    const link = await createLink(owner.agent, { originalUrl: 'https://example.com' });
    expect((await stranger.agent.get(`/api/analytics/${link._id}`)).status).toBe(404);
  });

  it('counts clicks older than 30 days in the breakdowns but not in clicks per day', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'old-and-new' });
    const click = (daysAgo, country) => {
      const timestamp = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
      return { urlId: link._id, browser: 'Chrome', os: 'iOS', device: 'Mobile', country, referrer: 'Direct', source: 'Direct', timestamp, day: toDay(timestamp), visitorHash: `v${daysAgo}` };
    };
    await writeClicks([click(400, 'DE'), click(400, 'DE'), click(0, 'US')]);

    const { stats, charts } = (await agent.get(`/api/analytics/${link._id}`)).body.data;
    expect(charts.byCountry).toEqual([{ name: 'DE', value: 2 }, { name: 'US', value: 1 }]);
    expect(stats.uniqueVisitors).toBe(2);
    expect(charts.clicksByDay.reduce((sum, d) => sum + d.clicks, 0)).toBe(1);
  });
});

describe('GET /api/analytics/:urlId/clicks.csv', () => {
  it('streams every click as CSV with formula-looking values made safe', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'export' });
    await visit('export', { referer: 'https://evil.example/=cmd' });
    await visit('export', { 'user-agent': '=HYPERLINK("x")' });
    await flushClicks();

    const res = await agent.get(`/api/analytics/${link._id}/clicks.csv`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toContain('clicks-export.csv');
    const lines = res.text.trim().split('\n');
    expect(lines[0]).toBe('"timestamp","browser","os","device","country","source","referrer"');
    expect(lines).toHaveLength(3);
  });

  it("answers 404 for another user's link", async () => {
    const owner = await signedInAgent();
    const stranger = await signedInAgent();
    const link = await createLink(owner.agent, { originalUrl: 'https://example.com' });
    expect((await stranger.agent.get(`/api/analytics/${link._id}/clicks.csv`)).status).toBe(404);
  });
});

describe('clicksPerDay', () => {
  it('fills days without clicks with zero, oldest first', () => {
    const now = Date.parse('2026-12-13T12:00:00Z');
    expect(clicksPerDay([{ day: '2026-12-12', clicks: 4 }], 3, now)).toEqual([
      { date: '2026-12-11', clicks: 0 },
      { date: '2026-12-12', clicks: 4 },
      { date: '2026-12-13', clicks: 0 },
    ]);
  });
});
