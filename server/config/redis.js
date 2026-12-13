import Redis from 'ioredis';

// Redis is optional. Without REDIS_URL every instance uses only its own
// in-memory cache. The database may be shared with other projects, so every
// key starts with REDIS_KEY_PREFIX and nothing here ever flushes the database.
export const REDIS_PREFIX = process.env.REDIS_KEY_PREFIX || 'hoplynk:';

// A free Redis plan has a monthly command quota, so each instance stops using
// Redis for the rest of the UTC day once it has sent this many commands.
const DAILY_COMMAND_BUDGET = Number(process.env.REDIS_DAILY_COMMAND_BUDGET) || 5000;

let client = null;
let budget = { day: '', used: 0 };

const createClient = () => {
  const redis = new Redis(process.env.REDIS_URL, {
    // Fail fast instead of queueing, so a Redis outage only means cache misses
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
  });
  redis.on('error', (err) => console.error('Redis error:', err.message));
  return redis;
};

/**
 * Returns the Redis client, or null when Redis isn't configured or today's
 * command budget is spent. Each call counts as one command.
 * @returns {import('ioredis').Redis|null}
 */
export const getRedis = () => {
  if (!process.env.REDIS_URL) return null;

  const today = new Date().toISOString().slice(0, 10);
  if (budget.day !== today) budget = { day: today, used: 0 };
  if (budget.used >= DAILY_COMMAND_BUDGET) return null;
  budget.used += 1;

  if (!client) client = createClient();
  return client;
};

export const closeRedis = async () => {
  if (!client) return;
  await client.quit().catch(() => client.disconnect());
  client = null;
};
