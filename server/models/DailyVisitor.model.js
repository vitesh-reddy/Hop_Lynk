import mongoose from 'mongoose';

// Marks that a visitor hash has been seen for a link on a day. The unique
// index makes a second click from the same visitor fail to insert, which is
// how unique visitors are counted. Markers expire after two days.
const dailyVisitorSchema = new mongoose.Schema({
  urlId: { type: mongoose.Schema.Types.ObjectId, ref: 'Url', required: true },
  day: { type: String, required: true },
  hash: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

dailyVisitorSchema.index({ urlId: 1, day: 1, hash: 1 }, { unique: true });
dailyVisitorSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2 * 24 * 60 * 60 });

export default mongoose.model('DailyVisitor', dailyVisitorSchema);
