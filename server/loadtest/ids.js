import mongoose from 'mongoose';

/*
 * Prints the ids the analytics test needs: the seeded account and its heavy and aged links.
 *
 *   MONGO_URI=... DEMO_EMAIL=... node loadtest/ids.js
 */
await mongoose.connect(process.env.MONGO_URI);
const { db } = mongoose.connection;
const user = await db.collection('users').findOne({ email: process.env.DEMO_EMAIL });
const heavy = await db.collection('urls').find({ shortCode: /^(heavy|aged)-/ }).project({ shortCode: 1 }).toArray();
console.log(JSON.stringify({ user: String(user._id), heavy: Object.fromEntries(heavy.map((u) => [u.shortCode, String(u._id)])) }));
await mongoose.disconnect();
