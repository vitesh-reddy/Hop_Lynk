import mongoose from 'mongoose';

/*
 * Prints how many clicks the database holds, counted four ways. The
 * difference between a reading before and after a load test, compared with
 * the number of redirects the test got, shows whether any click was lost.
 *
 *   MONGO_URI=... node loadtest/counts.js
 */
await mongoose.connect(process.env.MONGO_URI);
const { db } = mongoose.connection;
const sum = async (collection, field) =>
  (await db.collection(collection).aggregate([{ $group: { _id: null, total: { $sum: `$${field}` } } }]).toArray())[0]?.total ?? 0;

console.log(JSON.stringify({
  rawClicks: await db.collection('analytics').countDocuments(),
  linkCounters: await sum('urls', 'totalClicks'),
  dailyStatClicks: await sum('dailystats', 'clicks'),
  allTimeStatClicks: await sum('linkstats', 'clicks'),
}));
await mongoose.disconnect();
