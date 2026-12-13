import { describe, expect, it } from 'vitest';

// Set before the overview service is imported, which reads it once
process.env.OVERVIEW_CACHE_TTL_MS = '1';

describe('GET /api/public/overview without caching', () => {
  it('counts links, clicks, the last 7 days and the top referrer and country', async () => {
    const { flushClicks } = await import('../services/click.service.js');
    const { signedInAgent, createLink, app, request } = await import('./helpers.js');

    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'site2' });
    await agent.patch(`/api/urls/${link._id}/toggle`);
    await createLink(agent, { originalUrl: 'https://example.org', customAlias: 'site3' });
    await request(app).get('/r/site3').set('referer', 'https://www.reddit.com/r/x').redirects(0);
    await request(app).get('/r/site3').set('referer', 'https://www.reddit.com/r/y').redirects(0);
    await flushClicks();
    await new Promise((resolve) => setTimeout(resolve, 5));

    const { data } = (await request(app).get('/api/public/overview')).body;
    expect(data).toMatchObject({ totalUrls: 2, activeLinks: 1, totalClicks: 2, clicksLast7Days: 2, topReferrer: 'Reddit', topCountry: 'Unknown' });
    expect(data.clicksByDay).toHaveLength(14);
  });
});
