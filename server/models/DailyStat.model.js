import mongoose from 'mongoose';

const counts = { type: Map, of: Number, default: {} };

// One document per link per UTC day. Clicks are counted into it as they are
// recorded, so the analytics page reads a few small documents instead of
// grouping every raw click.
const dailyStatSchema = new mongoose.Schema({
  urlId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Url',
    required: true,
  },
  day: { type: String, required: true }, // YYYY-MM-DD, UTC
  clicks: { type: Number, default: 0 },
  uniqueVisitors: { type: Number, default: 0 },
  browsers: counts,
  os: counts,
  devices: counts,
  countries: counts,
  referrers: counts,
});

dailyStatSchema.index({ urlId: 1, day: 1 }, { unique: true });
dailyStatSchema.index({ day: 1 });

export default mongoose.model('DailyStat', dailyStatSchema);
