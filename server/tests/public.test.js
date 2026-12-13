import { describe, expect, it } from 'vitest';
import { flushClicks } from '../services/click.service.js';
import { signedInAgent, createLink, app, request } from './helpers.js';

describe('GET /api/public/overview', () => {
  it('reports site totals from the daily stats and reuses them for a minute', async () => {
    const empty = await request(app).get('/api/public/overview');
    expect(empty.body.data).toMatchObject({ totalUrls: 0, totalClicks: 0, topReferrer: 'Direct', topCountry: 'Unknown' });

    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'site' });
    await request(app).get('/r/site').set('referer', 'https://www.reddit.com/r/x').redirects(0);
    await flushClicks();

    // Still the cached result
    expect((await request(app).get('/api/public/overview')).body.data.totalUrls).toBe(0);
  });
});
