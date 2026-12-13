import { describe, expect, it } from 'vitest';
import Url from '../models/Url.model.js';
import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import DailyVisitor from '../models/DailyVisitor.model.js';
import LinkStat from '../models/LinkStat.model.js';
import { flushClicks } from '../services/click.service.js';
import { toDay } from '../utils/visitorHash.js';
import { signedInAgent, createLink, app, request } from './helpers.js';

describe('creating links', () => {
  it('creates a link with a random 8-character code and hides the password hash', async () => {
    const { agent } = await signedInAgent();
    const res = await agent.post('/api/urls').send({ originalUrl: 'example.com', password: 'open-sesame' });
    expect(res.status).toBe(201);
    expect(res.body.data.shortCode).toHaveLength(8);
    expect(res.body.data.isProtected).toBe(true);
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it.each([
    [{ originalUrl: 'ftp://example.com' }, 400],
    [{}, 400],
    [{ originalUrl: 'https://example.com', customAlias: 'a!' }, 400],
    [{ originalUrl: 'https://example.com', expiresAt: '2000-01-01' }, 400],
    [{ originalUrl: 'https://example.com', maxClicks: 0 }, 400],
    [{ originalUrl: 'https://example.com', maxClicks: 1.5 }, 400],
    [{ originalUrl: 'https://example.com', password: 'abc' }, 400],
  ])('rejects %j with %i', async (body, status) => {
    const { agent } = await signedInAgent();
    expect((await agent.post('/api/urls').send(body)).status).toBe(status);
  });

  it('rejects an alias that is taken', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'taken' });
    expect((await agent.post('/api/urls').send({ originalUrl: 'https://example.org', customAlias: 'taken' })).status).toBe(409);
  });

  it('draws a new code when the random one is taken', async () => {
    const { agent } = await signedInAgent();
    const first = await createLink(agent, { originalUrl: 'https://example.com' });
    const second = await createLink(agent, { originalUrl: 'https://example.org' });
    expect(first.shortCode).not.toBe(second.shortCode);
  });

  it('requires a session', async () => {
    expect((await request(app).post('/api/urls').send({ originalUrl: 'https://example.com' })).status).toBe(401);
  });
});

describe('listing links', () => {
  it('pages results and treats search text literally', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com/a(b)', customAlias: 'paren' });
    await createLink(agent, { originalUrl: 'https://example.com/plain', customAlias: 'plain' });

    const search = await agent.get('/api/urls').query({ search: 'a(b' });
    expect(search.status).toBe(200);
    expect(search.body.urls.map((u) => u.shortCode)).toEqual(['paren']);

    const page = await agent.get('/api/urls').query({ page: 'x', limit: 1 });
    expect(page.body.pagination).toMatchObject({ total: 2, page: 1, limit: 1, pages: 2 });
  });

  it('adds the last 14 days of clicks to each link, oldest first, with zeros for quiet days', async () => {
    const { agent } = await signedInAgent();
    const busy = await createLink(agent, { originalUrl: 'https://example.com/busy', customAlias: 'busy' });
    await createLink(agent, { originalUrl: 'https://example.com/quiet', customAlias: 'quiet' });
    const daysAgo = (n) => toDay(new Date(Date.now() - n * 86400000));
    await DailyStat.create([
      { urlId: busy._id, day: daysAgo(0), clicks: 5 },
      { urlId: busy._id, day: daysAgo(3), clicks: 2 },
      { urlId: busy._id, day: daysAgo(14), clicks: 9 },
    ]);

    const { urls } = (await agent.get('/api/urls')).body;
    const byCode = Object.fromEntries(urls.map((u) => [u.shortCode, u.clicksLast14Days]));
    expect(byCode.busy).toHaveLength(14);
    expect(byCode.busy.at(-1)).toBe(5);
    expect(byCode.busy.at(-4)).toBe(2);
    expect(byCode.busy.reduce((sum, n) => sum + n, 0)).toBe(7);
    expect(byCode.quiet).toEqual(Array(14).fill(0));
  });
});

describe('changing links', () => {
  it('updates the destination, alias, expiry, click limit and password', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'before' });

    const future = new Date(Date.now() + 86400000).toISOString();
    const res = await agent.patch(`/api/urls/${link._id}`).send({
      originalUrl: 'example.org', customAlias: 'after', expiresAt: future, maxClicks: 10, password: 'new-secret', isActive: false,
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ originalUrl: 'https://example.org', shortCode: 'after', maxClicks: 10, isProtected: true, isActive: false });

    const cleared = await agent.patch(`/api/urls/${link._id}`).send({ maxClicks: null, password: null, expiresAt: null, customAlias: '' });
    expect(cleared.body.data).toMatchObject({ maxClicks: null, isProtected: false, expiresAt: null, shortCode: 'after' });
    expect((await Url.findById(link._id).select('+passwordHash').lean()).passwordHash).toBeNull();
  });

  it.each([
    [{ originalUrl: 'ftp://x.example' }, 400],
    [{ customAlias: 'a!' }, 400],
    [{ expiresAt: '2000-01-01' }, 400],
    [{ maxClicks: -1 }, 400],
  ])('rejects the update %j with %i', async (body, status) => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com' });
    expect((await agent.patch(`/api/urls/${link._id}`).send(body)).status).toBe(status);
  });

  it('rejects an alias that another link has', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'mine' });
    const other = await createLink(agent, { originalUrl: 'https://example.org' });
    expect((await agent.patch(`/api/urls/${other._id}`).send({ customAlias: 'mine' })).status).toBe(409);
  });

  it('toggles a link and gets it back', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com' });
    expect((await agent.patch(`/api/urls/${link._id}/toggle`)).body.data.isActive).toBe(false);
    expect((await agent.get(`/api/urls/${link._id}`)).body.data.isActive).toBe(false);
  });

  it('deletes a link with its raw clicks, daily and all-time stats and visitor markers', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'bye' });
    await request(app).get('/r/bye').redirects(0);
    await flushClicks();

    expect((await agent.delete(`/api/urls/${link._id}`)).status).toBe(200);
    for (const model of [Analytics, DailyStat, DailyVisitor, LinkStat]) {
      expect(await model.countDocuments({ urlId: link._id })).toBe(0);
    }
    expect((await request(app).get('/r/bye').redirects(0)).headers.location).toBe('/link-not-found');
  });

  it("answers 404 for another user's link and 400 for a bad id", async () => {
    const owner = await signedInAgent();
    const stranger = await signedInAgent();
    const link = await createLink(owner.agent, { originalUrl: 'https://example.com' });

    for (const call of [
      (a) => a.get(`/api/urls/${link._id}`),
      (a) => a.patch(`/api/urls/${link._id}`).send({ isActive: false }),
      (a) => a.patch(`/api/urls/${link._id}/toggle`),
      (a) => a.delete(`/api/urls/${link._id}`),
    ]) {
      expect((await call(stranger.agent)).status).toBe(404);
    }
    expect((await owner.agent.get('/api/urls/not-an-id')).status).toBe(400);
  });
});
