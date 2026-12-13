import { LruCache } from '../utils/lruCache.js';
import { readArgs } from './args.js';

/*
 * Measures the memory a full in-process cache takes, with entries shaped like
 * the real ones: links as findLink() stores them, or visitor markers as the
 * click service keys them. Run with --expose-gc so the readings are settled.
 *
 *   node --expose-gc loadtest/cacheMemory.js --kind links --entries 10000
 *   node --expose-gc loadtest/cacheMemory.js --kind visitors --entries 100000
 */
const args = readArgs({ kind: 'links', entries: 10000 });
const entries = Number(args.entries);
const settle = () => {
  global.gc();
  global.gc();
  return process.memoryUsage().heapUsed;
};

const entry = {
  links: (i) => [`lt${i}`, {
    id: '6b1db27d389cd78b20635ea7',
    originalUrl: `https://example.com/load-test/${i}/with/a/path/of/typical/length?utm_source=newsletter`,
    isActive: true,
    expiresAt: null,
    maxClicks: null,
    isProtected: false,
  }],
  // Link id, UTC day and a 32-character visitor hash, as markerKey() builds them
  visitors: (i) => [`6b1db27d389cd78b20635ea7|2026-12-13|${i.toString(16).padStart(32, '0')}`, true],
}[args.kind];

const before = settle();
const cache = new LruCache({ maxEntries: entries, ttlMs: 60000 });
for (let i = 0; i < entries; i += 1) cache.set(...entry(i));
const after = settle();

console.log(JSON.stringify({ kind: args.kind, entries: cache.size, heapBytes: after - before, bytesPerEntry: Math.round((after - before) / entries) }));
