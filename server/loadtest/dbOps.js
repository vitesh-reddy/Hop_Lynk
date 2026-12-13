import mongoose from 'mongoose';

/*
 * Prints how many insert, update, find and findAndModify commands MongoDB has
 * received. Each command is one round trip, however many documents it carries,
 * so the difference between a reading before and after a run is the database
 * work that run caused.
 *
 *   MONGO_URI=... node loadtest/dbOps.js
 */
await mongoose.connect(process.env.MONGO_URI);
const { metrics } = await mongoose.connection.db.admin().serverStatus();
const names = ['insert', 'update', 'find', 'findAndModify'];
console.log(JSON.stringify(Object.fromEntries(names.map((name) => [name, Number(metrics.commands[name]?.total ?? 0)]))));
await mongoose.disconnect();
