import { describe, expect, it, vi } from 'vitest';
import Url from '../models/Url.model.js';
import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import { flushClicks } from '../services/click.service.js';
import { findLink } from '../services/redirect.service.js';
import { signedInAgent, createLink, app, request } from './helpers.js';

const visit = (code, headers = {}) => request(app).get(`/r/${code}`).set(headers).redirects(0);

describe('GET /r/:shortCode', () => {
  it('sends a missing code to /link-not-found', async () => {
    const res = await visit('nope123');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/link-not-found');
  });

  it('redirects to the original URL and records the click after the response', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'example.com/a', customAlias: 'go-a' });

    const res = await visit('go-a', { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', referer: 'https://l.instagram.com/' });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('https://example.com/a');

    await flushClicks();
    const url = await Url.findById(link._id).lean();
    expect(url.totalClicks).toBe(1);
    expect(url.lastVisitedAt).toBeTruthy();
    expect(await Analytics.countDocuments({ urlId: link._id })).toBe(1);

    const [day] = await DailyStat.find({ urlId: link._id }).lean();
    expect(day.clicks).toBe(1);
    expect(day.uniqueVisitors).toBe(1);
    expect(day.devices.Mobile).toBe(1);
    expect(day.referrers.Instagram).toBe(1);
  });

  it('counts a repeat visitor once and a different visitor again', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'uniq' });

    await visit('uniq', { 'user-agent': 'one' });
    await visit('uniq', { 'user-agent': 'one' });
    await visit('uniq', { 'user-agent': 'two' });
    await flushClicks();

    const [day] = await DailyStat.find({ urlId: link._id }).lean();
    expect(day.clicks).toBe(3);
    expect(day.uniqueVisitors).toBe(2);
  });

  it('sends a switched-off link to /link-expired', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'off-link' });
    await agent.patch(`/api/urls/${link._id}/toggle`);

    const res = await visit('off-link');
    expect(res.headers.location).toBe('/link-expired');
  });

  it('sends a link past its expiry to /link-expired', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'old-link' });
    await Url.updateOne({ _id: link._id }, { expiresAt: new Date(Date.now() - 1000) });

    const res = await visit('old-link');
    expect(res.headers.location).toBe('/link-expired');
  });

  it('sends a password-protected link to the unlock page', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'secret', password: 'open-sesame' });

    const res = await visit('secret');
    expect(res.headers.location).toBe('/unlock/secret');
  });

  it('stops a one-time link after its first click, and counts it exactly', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'once', maxClicks: 1 });

    const [first, second] = await Promise.all([visit('once'), visit('once')]);
    const locations = [first.headers.location, second.headers.location].sort();
    expect(locations).toEqual(['/link-expired', 'https://example.com']);

    await flushClicks();
    expect((await Url.findById(link._id).lean()).totalClicks).toBe(1);
  });

  it('serves a new destination right after the owner edits the link', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com/old', customAlias: 'moving' });
    await visit('moving');

    await agent.patch(`/api/urls/${link._id}`).send({ originalUrl: 'https://example.com/new' });
    const res = await visit('moving');
    expect(res.headers.location).toBe('https://example.com/new');
  });

  it('serves a link created after its code was cached as missing', async () => {
    expect((await visit('later')).headers.location).toBe('/link-not-found');
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com/later', customAlias: 'later' });
    expect((await visit('later')).headers.location).toBe('https://example.com/later');
  });

  it('prefixes CLIENT_URL on the error pages when it is set', async () => {
    process.env.CLIENT_URL = 'https://app.example.com';
    const res = await visit('missing-code');
    delete process.env.CLIENT_URL;
    expect(res.headers.location).toBe('https://app.example.com/link-not-found');
  });

  it('sends one MongoDB query for a burst of misses on the same code', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com/burst', customAlias: 'burst' });
    const { clearLinkCache } = await import('../services/redirect.service.js');
    clearLinkCache();

    const spy = vi.spyOn(Url, 'findOne');
    const links = await Promise.all(Array.from({ length: 20 }, () => findLink('burst')));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(new Set(links.map((l) => l.originalUrl))).toEqual(new Set(['https://example.com/burst']));
    spy.mockRestore();
  });
});
