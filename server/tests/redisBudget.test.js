import { afterAll, describe, expect, it, vi } from 'vitest';

vi.mock('ioredis', async () => ({ default: (await import('ioredis-mock')).default }));
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.REDIS_DAILY_COMMAND_BUDGET = '2';

const { getRedis, closeRedis } = await import('../config/redis.js');

afterAll(async () => {
  await closeRedis();
  delete process.env.REDIS_URL;
});

describe('Redis command budget', () => {
  it('stops handing out the client once the daily budget is spent, and starts again the next day', () => {
    expect(getRedis()).not.toBeNull();
    expect(getRedis()).not.toBeNull();
    expect(getRedis()).toBeNull();

    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
    expect(getRedis()).not.toBeNull();
    vi.useRealTimers();
  });

  it('logs Redis connection errors instead of crashing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000));
    getRedis().emit('error', new Error('boom'));
    vi.useRealTimers();
    expect(error).toHaveBeenCalledWith('Redis error:', 'boom');
  });

  it('returns null without REDIS_URL', () => {
    delete process.env.REDIS_URL;
    expect(getRedis()).toBeNull();
    process.env.REDIS_URL = 'redis://localhost:6379';
  });
});
