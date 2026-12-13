import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

// Set before the click service is imported, which reads it once
process.env.CLICK_BATCH_SIZE = '2';
process.env.CLICK_FLUSH_MS = '600000';

describe('recordClick with a full batch', () => {
  it('writes as soon as the buffer reaches CLICK_BATCH_SIZE, without waiting for the timer', async () => {
    const { default: Analytics } = await import('../models/Analytics.model.js');
    const { recordClick } = await import('../services/click.service.js');
    const urlId = new mongoose.Types.ObjectId();
    const click = { urlId, browser: 'Chrome', os: 'iOS', device: 'Mobile', country: 'US', referrer: 'Direct', source: 'Direct', timestamp: new Date(), day: '2026-12-13' };

    recordClick({ ...click, visitorHash: 'a' });
    recordClick({ ...click, visitorHash: 'b' });
    await vi.waitFor(async () => expect(await Analytics.countDocuments({ urlId })).toBe(2));
  });
});
