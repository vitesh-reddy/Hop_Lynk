import { describe, expect, it } from 'vitest';

// Set before the Analytics model is imported, which reads it once
process.env.CLICK_RETENTION_DAYS = '30';

describe('CLICK_RETENTION_DAYS', () => {
  it('adds a TTL index that expires raw clicks after that many days', async () => {
    const { default: Analytics } = await import('../models/Analytics.model.js');
    await Analytics.init();
    const ttl = (await Analytics.collection.indexes()).find((index) => index.expireAfterSeconds);
    expect(ttl).toMatchObject({ key: { timestamp: 1 }, expireAfterSeconds: 30 * 24 * 60 * 60 });
  });
});
