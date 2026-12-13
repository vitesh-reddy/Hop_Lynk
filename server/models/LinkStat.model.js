import mongoose from 'mongoose';

const counts = { type: Map, of: Number, default: {} };

// One document per link with its all-time totals. Clicks are counted into it
// by the same batches that update the daily stats, so the analytics page reads
// one document for its breakdowns however many days the link has existed.
const linkStatSchema = new mongoose.Schema({
  urlId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Url',
    required: true,
  },
  clicks: { type: Number, default: 0 },
  uniqueVisitors: { type: Number, default: 0 }, // the sum of each day's unique visitors
  browsers: counts,
  os: counts,
  devices: counts,
  countries: counts,
  referrers: counts,
});

linkStatSchema.index({ urlId: 1 }, { unique: true });

export default mongoose.model('LinkStat', linkStatSchema);
