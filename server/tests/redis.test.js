import { afterAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

vi.mock('ioredis', async () => ({ default: (await import('ioredis-mock')).default }));
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.REDIS_KEY_PREFIX = 'test:';

const { default: Url } = await import('../models/Url.model.js');
const { findLink, forgetLink, clearLinkCache } = await import('../services/redirect.service.js');
const { getRedis, closeRedis } = await import('../config/redis.js');

const makeLink = (shortCode) => Url.create({ userId: new mongoose.Types.ObjectId(), originalUrl: 'https://example.com/r', shortCode });

afterAll(async () => {
  await closeRedis();
  await closeRedis();
  delete process.env.REDIS_URL;
});

describe('Redis link cache', () => {
  it('shares a found link through Redis, so another instance skips MongoDB', async () => {
    await makeLink('shared1');
    await findLink('shared1');
    await vi.waitFor(async () => expect(await getRedis().get('test:link:shared1')).toBeTruthy());

    clearLinkCache(); // what a second instance would see
    const spy = vi.spyOn(Url, 'findOne');
    expect((await findLink('shared1')).originalUrl).toBe('https://example.com/r');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('never writes a missing code to Redis', async () => {
    expect(await findLink('missing1')).toBeNull();
    expect(await getRedis().get('test:link:missing1')).toBeNull();
  });

  it('deletes the shared entry when a link changes', async () => {
    await makeLink('shared2');
    await findLink('shared2');
    await vi.waitFor(async () => expect(await getRedis().get('test:link:shared2')).toBeTruthy());
    await forgetLink('shared2');
    expect(await getRedis().get('test:link:shared2')).toBeNull();
  });

  it('falls back to MongoDB when Redis fails', async () => {
    await makeLink('shared3');
    const redis = getRedis();
    const get = vi.spyOn(redis, 'get').mockRejectedValueOnce(new Error('connection lost'));
    expect((await findLink('shared3')).originalUrl).toBe('https://example.com/r');
    get.mockRestore();
  });
});
