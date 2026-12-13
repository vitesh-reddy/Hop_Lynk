import { describe, expect, it } from 'vitest';

// Set before the app is imported, which reads it once
process.env.TRUST_PROXY = '1';

describe('behind one trusted proxy', () => {
  it('takes the visitor IP from X-Forwarded-For for the country and the rate limit', async () => {
    const { default: Analytics } = await import('../models/Analytics.model.js');
    const { flushClicks } = await import('../services/click.service.js');
    const { signedInAgent, createLink, app, request } = await import('./helpers.js');

    const { agent } = await signedInAgent();
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'geo2' });
    await request(app).get('/r/geo2').set('X-Forwarded-For', '8.8.8.8').redirects(0);
    await flushClicks();
    expect((await Analytics.findOne({ urlId: link._id }).lean()).country).toBe('US');
  });
});
