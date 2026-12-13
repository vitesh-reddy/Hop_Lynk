import mongoose from 'mongoose';

const analyticsSchema = new mongoose.Schema({
  urlId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Url',
    required: true,
  },
  browser: { type: String, default: 'Unknown' },
  os: { type: String, default: 'Unknown' },
  device: { type: String, default: 'Unknown' },
  country: { type: String, default: 'Unknown' },
  referrer: { type: String, default: 'Direct', maxlength: 500 },
  source: { type: String, default: 'Direct' },
  // No raw IP stored — privacy compliant
  timestamp: { type: Date, default: Date.now },
});

// Recent clicks and the CSV export read raw clicks by link, newest first.
// Breakdowns come from LinkStat and DailyStat, so raw clicks need no other indexes.
analyticsSchema.index({ urlId: 1, timestamp: -1 });

// Raw clicks are kept forever unless CLICK_RETENTION_DAYS is set
const retentionDays = Number(process.env.CLICK_RETENTION_DAYS);
if (retentionDays > 0) {
  analyticsSchema.index({ timestamp: 1 }, { expireAfterSeconds: retentionDays * 24 * 60 * 60 });
}

export default mongoose.model('Analytics', analyticsSchema);
