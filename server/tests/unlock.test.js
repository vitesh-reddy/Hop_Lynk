import { describe, expect, it } from 'vitest';
import Url from '../models/Url.model.js';
import { flushClicks } from '../services/click.service.js';
import { signedInAgent, createLink, app, request } from './helpers.js';

const unlock = (code, password) => request(app).post(`/api/public/links/${code}/unlock`).send({ password });

describe('POST /api/public/links/:shortCode/unlock', () => {
  it('returns the destination for the right password and records the click', async () => {
    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com/private', customAlias: 'vault', password: 'open-sesame' });

    const res = await unlock('vault', 'open-sesame');
    expect(res.status).toBe(200);
    expect(res.body.data.originalUrl).toBe('https://example.com/private');

    await flushClicks();
    expect((await Url.findById(link._id).lean()).totalClicks).toBe(1);
  });

  it('answers 401 for a wrong or missing password', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'vault2', password: 'open-sesame' });

    expect((await unlock('vault2', 'guess')).status).toBe(401);
    expect((await request(app).post('/api/public/links/vault2/unlock')).status).toBe(401);
  });

  it('answers 404 for a missing link and 410 for a closed one', async () => {
    expect((await unlock('no-such', 'x')).status).toBe(404);

    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'closed', password: 'open-sesame' });
    await agent.patch(`/api/urls/${link._id}/toggle`);
    expect((await unlock('closed', 'open-sesame')).status).toBe(410);
  });

  it('returns the destination of a link that has no password', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com/open', customAlias: 'open' });
    const res = await unlock('open');
    expect(res.body.data.originalUrl).toBe('https://example.com/open');
  });

  it('applies the click limit to unlocked visits', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'one-shot', password: 'open-sesame', maxClicks: 1 });

    expect((await unlock('one-shot', 'open-sesame')).status).toBe(200);
    expect((await unlock('one-shot', 'open-sesame')).status).toBe(410);
  });
});
