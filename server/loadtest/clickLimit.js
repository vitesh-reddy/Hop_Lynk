import mongoose from 'mongoose';
import { readArgs } from './args.js';

/*
 * Checks that a click limit holds under concurrency. It gives one new link a
 * limit, fires many more requests than that at it in parallel, and counts
 * how many were sent to the destination and how many to /link-expired.
 * Each run uses a fresh short code, so earlier runs never skew the count.
 *
 *   MONGO_URI=... node loadtest/clickLimit.js --url http://127.0.0.1:4200 --limit 1000 --requests 5000 --concurrency 200
 */
const args = readArgs({ url: 'http://127.0.0.1:3000', limit: 1000, requests: 5000, concurrency: 200 });
const limit = Number(args.limit);
const code = `limit-${Date.now()}`;

await mongoose.connect(process.env.MONGO_URI);
const urls = mongoose.connection.db.collection('urls');
const owner = await mongoose.connection.db.collection('users').findOne({});
const { insertedId } = await urls.insertOne({
  userId: owner._id, originalUrl: 'https://example.com/limited', shortCode: code, customAlias: code,
  isActive: true, expiresAt: null, totalClicks: 0, maxClicks: limit, isProtected: false, passwordHash: null,
  lastVisitedAt: null, createdAt: new Date(), updatedAt: new Date(),
});

const outcomes = {};
let sent = 0;
const worker = async () => {
  while (sent < Number(args.requests)) {
    sent += 1;
    const res = await fetch(`${args.url}/r/${code}`, { redirect: 'manual' });
    const location = res.headers.get('location') || `status ${res.status}`;
    outcomes[location] = (outcomes[location] || 0) + 1;
  }
};
const started = Date.now();
await Promise.all(Array.from({ length: Number(args.concurrency) }, worker));
const seconds = (Date.now() - started) / 1000;

const stored = await urls.findOne({ _id: insertedId });
console.log(JSON.stringify({ code, limit, requests: Number(args.requests), concurrency: Number(args.concurrency), seconds, outcomes, totalClicksStored: stored.totalClicks }));
await mongoose.disconnect();
