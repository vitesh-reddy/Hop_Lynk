import { waitUntil } from '@vercel/functions';
import Url from '../models/Url.model.js';
import Analytics from '../models/Analytics.model.js';
import DailyStat from '../models/DailyStat.model.js';
import DailyVisitor from '../models/DailyVisitor.model.js';
import LinkStat from '../models/LinkStat.model.js';
import { encodeStatKey } from '../utils/statKeys.js';
import { LruCache } from '../utils/lruCache.js';

// Clicks wait in memory and are written in batches: one insertMany for the raw
// clicks, one insertMany for any visitor markers this worker hasn't written
// yet, and one bulkWrite each for link counters, daily stats and all-time
// stats, however many clicks the batch holds. A crash loses the clicks still
// in memory, about one flush interval's worth.
const BATCH_SIZE = Number(process.env.CLICK_BATCH_SIZE) || 500;
const FLUSH_INTERVAL_MS = Number(process.env.CLICK_FLUSH_MS) || 1000;

// If MongoDB falls behind, clicks pile up in memory. Past this many, new clicks
// are dropped and counted, so a slow database can't exhaust the API's memory
// and redirects keep working.
const MAX_PENDING_CLICKS = Number(process.env.CLICK_MAX_PENDING) || 100000;

// A Vercel function can be frozen between requests, so there a click is
// written straight away and waitUntil keeps the function alive until it's done.
const isServerless = () => Boolean(process.env.VERCEL);

// Visitors this worker has already marked, by link, day and visitor hash. A
// marker the worker has written, or found already written, needs no second
// insert that day, so repeat visitors cost no database work. Without this,
// workers re-inserting the same duplicate markers contend on the unique index
// and the write rate collapses. Bounded, so a flood of new visitors can't grow
// it without limit. An evicted visitor is checked against the database again.
const seenVisitors = new LruCache({
  maxEntries: Number(process.env.VISITOR_CACHE_SIZE) || 100000,
  ttlMs: 26 * 60 * 60 * 1000,
});

let buffer = [];
let timer = null;
let pending = Promise.resolve();
let unwritten = 0; // buffered plus queued for writing
let dropped = 0;

const logWriteError = (err) => console.error('Click write error:', err.message);

const isDuplicateOnly = (err) => {
  const writeErrors = [].concat(err.writeErrors ?? []);
  return writeErrors.length > 0 && writeErrors.every((w) => w.code === 11000);
};

const markerKey = (e) => `${e.urlId}|${e.day}|${e.visitorHash}`;

/**
 * Inserts a visitor marker for the first click of each visitor in the batch
 * that this worker hasn't marked yet. A marker that already exists fails on
 * the unique index, which means another worker counted that visitor first.
 * @returns {Promise<Set<number>>} Indexes of the clicks from new visitors
 */
const insertVisitorMarkers = async (events) => {
  const firstClickByKey = new Map();
  events.forEach((e, i) => {
    const key = markerKey(e);
    if (!firstClickByKey.has(key) && !seenVisitors.get(key).hit) firstClickByKey.set(key, i);
  });
  const candidates = [...firstClickByKey.values()];
  if (candidates.length === 0) return new Set();

  const docs = candidates.map((i) => ({ urlId: events[i].urlId, day: events[i].day, hash: events[i].visitorHash, createdAt: events[i].timestamp }));
  let repeated = new Set();
  try {
    await DailyVisitor.collection.insertMany(docs, { ordered: false });
  } catch (err) {
    if (!isDuplicateOnly(err)) throw err;
    repeated = new Set([].concat(err.writeErrors).map((w) => w.index));
  }

  // Only after the database has answered, so a failed batch is tried again
  firstClickByKey.forEach((_, key) => seenVisitors.set(key, true));
  return new Set(candidates.filter((_, docIndex) => !repeated.has(docIndex)));
};

const addCount = (counts, path) => {
  counts[path] = (counts[path] || 0) + 1;
};

/**
 * Writes a batch of clicks: the raw clicks, the link counters, and the daily
 * and all-time stats.
 * @param {object[]} events Click events from buildClickEvent(). A click with
 *   counted set was already added to totalClicks by claimLimitedClick().
 */
export const writeClicks = async (events) => {
  if (events.length === 0) return;

  await Analytics.insertMany(
    events.map(({ urlId, browser, os, device, country, referrer, source, timestamp }) => ({
      urlId, browser, os, device, country, referrer, source, timestamp,
    })),
    { ordered: false }
  );

  const newVisitors = await insertVisitorMarkers(events);

  const links = new Map();
  const days = new Map();
  const lifetimes = new Map();
  events.forEach((e, i) => {
    const urlKey = String(e.urlId);

    const link = links.get(urlKey) || { clicks: 0, lastVisitedAt: e.timestamp };
    if (!e.counted) link.clicks += 1;
    if (e.timestamp > link.lastVisitedAt) link.lastVisitedAt = e.timestamp;
    links.set(urlKey, link);

    const dayKey = `${urlKey}|${e.day}`;
    const day = days.get(dayKey) || { urlId: e.urlId, day: e.day, inc: {} };
    days.set(dayKey, day);
    const lifetime = lifetimes.get(urlKey) || { urlId: e.urlId, inc: {} };
    lifetimes.set(urlKey, lifetime);

    const paths = [
      'clicks',
      `browsers.${encodeStatKey(e.browser)}`,
      `os.${encodeStatKey(e.os)}`,
      `devices.${encodeStatKey(e.device)}`,
      `countries.${encodeStatKey(e.country)}`,
      `referrers.${encodeStatKey(e.source)}`,
    ];
    if (newVisitors.has(i)) paths.push('uniqueVisitors');
    for (const path of paths) {
      addCount(day.inc, path);
      addCount(lifetime.inc, path);
    }
  });

  await Promise.all([
    Url.bulkWrite(
      [...links].map(([id, link]) => ({
        updateOne: {
          filter: { _id: id },
          update: {
            ...(link.clicks > 0 && { $inc: { totalClicks: link.clicks } }),
            $max: { lastVisitedAt: link.lastVisitedAt },
          },
        },
      })),
      { ordered: false }
    ),
    DailyStat.bulkWrite(
      [...days.values()].map((day) => ({
        updateOne: { filter: { urlId: day.urlId, day: day.day }, update: { $inc: day.inc }, upsert: true },
      })),
      { ordered: false }
    ),
    LinkStat.bulkWrite(
      [...lifetimes.values()].map((lifetime) => ({
        updateOne: { filter: { urlId: lifetime.urlId }, update: { $inc: lifetime.inc }, upsert: true },
      })),
      { ordered: false }
    ),
  ]);
};

/**
 * Writes every buffered click now. Batches are written one after another.
 * @returns {Promise<void>}
 */
export const flushClicks = () => {
  clearTimeout(timer);
  timer = null;
  if (buffer.length === 0) return pending;

  const batch = buffer;
  buffer = [];
  pending = pending
    .then(() => writeClicks(batch))
    .catch(logWriteError)
    .finally(() => {
      unwritten -= batch.length;
    });
  return pending;
};

/**
 * @returns {{ unwritten: number, dropped: number }} Clicks waiting to be written, and clicks dropped since start
 */
export const clickBacklog = () => ({ unwritten, dropped });

/**
 * Queues one click. Never throws and never delays the redirect.
 * @param {object} event From buildClickEvent()
 */
export const recordClick = (event) => {
  if (isServerless()) {
    waitUntil(writeClicks([event]).catch(logWriteError));
    return;
  }

  if (unwritten >= MAX_PENDING_CLICKS) {
    dropped += 1;
    if (dropped % 10000 === 1) console.error(`Click backlog full, ${dropped} clicks dropped so far`);
    return;
  }

  buffer.push(event);
  unwritten += 1;
  if (buffer.length >= BATCH_SIZE) {
    flushClicks();
  } else if (!timer) {
    timer = setTimeout(flushClicks, FLUSH_INTERVAL_MS);
    timer.unref();
  }
};
