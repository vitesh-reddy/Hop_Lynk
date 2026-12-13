import { describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

// Set before the click service is imported, which reads them once
process.env.CLICK_MAX_PENDING = '2';
process.env.CLICK_FLUSH_MS = '600000';

describe('a full click backlog', () => {
  it('drops new clicks once CLICK_MAX_PENDING are waiting, and accepts them again after a write', async () => {
    const { recordClick, flushClicks, clickBacklog } = await import('../services/click.service.js');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const click = { urlId: new mongoose.Types.ObjectId(), browser: 'Chrome', os: 'iOS', device: 'Mobile', country: 'US', referrer: 'Direct', source: 'Direct', timestamp: new Date(), day: '2026-12-13' };

    recordClick({ ...click, visitorHash: 'a' });
    recordClick({ ...click, visitorHash: 'b' });
    recordClick({ ...click, visitorHash: 'c' });
    expect(clickBacklog()).toEqual({ unwritten: 2, dropped: 1 });
    expect(error).toHaveBeenCalledWith('Click backlog full, 1 clicks dropped so far');

    await flushClicks();
    expect(clickBacklog().unwritten).toBe(0);
    recordClick({ ...click, visitorHash: 'd' });
    expect(clickBacklog()).toEqual({ unwritten: 1, dropped: 1 });
    error.mockRestore();
  });
});
