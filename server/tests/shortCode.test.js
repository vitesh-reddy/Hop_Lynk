import { describe, expect, it, vi } from 'vitest';

const codes = vi.hoisted(() => ({ queue: [] }));
vi.mock('../utils/generateShortCode.js', () => ({ generateShortCode: () => codes.queue.shift() ?? 'unused00' }));

const { signedInAgent, createLink } = await import('./helpers.js');

describe('random short codes', () => {
  it('draws again when the first random code is taken', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'dupe0000' });

    codes.queue = ['dupe0000', 'fresh000'];
    expect((await createLink(agent, { originalUrl: 'https://example.org' })).shortCode).toBe('fresh000');
  });

  it('gives up with 500 after 10 taken codes in a row', async () => {
    const { agent } = await signedInAgent();
    await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'dupe1111' });

    codes.queue = Array(12).fill('dupe1111');
    const res = await agent.post('/api/urls').send({ originalUrl: 'https://example.org' });
    expect(res.status).toBe(500);
  });
});
