import crypto from 'crypto';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, inject } from 'vitest';

beforeAll(async () => {
  await mongoose.connect(`${inject('mongoUri')}hoplynk-test-${crypto.randomUUID()}`);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

afterEach(async () => {
  const { flushClicks } = await import('../services/click.service.js');
  const { clearLinkCache } = await import('../services/redirect.service.js');
  await flushClicks();
  clearLinkCache();
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
