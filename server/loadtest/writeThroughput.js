import mongoose from 'mongoose';
import { writeClicks } from '../services/click.service.js';
import { readArgs } from './args.js';

/*
 * Measures how many clicks per second the write path can store, by calling
 * writeClicks() directly with full batches spread over the load-test links.
 * This is the rate the click buffer can drain at, so it has to stay above
 * the redirect rate for the buffer not to grow.
 *
 *   MONGO_URI=... JWT_SECRET=... node loadtest/writeThroughput.js --clicks 200000 --batch 500
 *
 * --visitors new gives every click a new visitor. --visitors repeat sends
 * every click from one visitor, so every visitor marker after the first per
 * link per day is a duplicate, which is the load test's case.
 */
const args = readArgs({ clicks: 200000, batch: 500, visitors: 'new' });
await mongoose.connect(process.env.MONGO_URI);
const links = await mongoose.connection.db.collection('urls').find({ shortCode: /^lt\d+$/ }).project({ _id: 1 }).toArray();

const total = Number(args.clicks);
const batchSize = Number(args.batch);
const day = new Date().toISOString().slice(0, 10);
const makeBatch = (offset) =>
  Array.from({ length: batchSize }, (_, i) => ({
    urlId: links[(offset + i) % links.length]._id,
    browser: 'Chrome', os: 'Android', device: 'Mobile', country: 'IN', referrer: 'https://l.instagram.com/', source: 'Instagram',
    timestamp: new Date(), day, visitorHash: args.visitors === 'repeat' ? 'one-visitor' : `wt-${process.pid}-${offset + i}`,
  }));

const started = process.hrtime.bigint();
for (let done = 0; done < total; done += batchSize) await writeClicks(makeBatch(done));
const seconds = Number(process.hrtime.bigint() - started) / 1e9;

console.log(JSON.stringify({ clicks: total, batchSize, visitors: args.visitors, links: links.length, seconds: Number(seconds.toFixed(2)), clicksPerSecond: Math.round(total / seconds) }));
await mongoose.disconnect();
