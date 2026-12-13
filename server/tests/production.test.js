import { describe, expect, it } from 'vitest';

// Set before the app is imported, which reads it once
process.env.NODE_ENV = 'production';
delete process.env.REDIRECT_RATE_LIMIT_MAX;

describe('the app in production', () => {
  it('hands paths outside /api to the built client and keeps API 404s as JSON', async () => {
    const { default: app } = await import('../app.js');
    const { default: request } = await import('supertest');

    const api = await request(app).get('/api/nope');
    expect(api.status).toBe(404);
    expect(api.body.message).toMatch(/not found/);

    // client/dist isn't built in tests, so sending index.html fails with 404
    const page = await request(app).get('/dashboard');
    expect(page.status).toBe(404);
    expect(page.body.success).toBe(false);
  });

  it('uses the default short-link limit of 300 a minute', async () => {
    const { default: app } = await import('../app.js');
    const { default: request } = await import('supertest');
    const res = await request(app).get('/r/anything').redirects(0);
    expect(res.headers['ratelimit-limit']).toBe('300');
  });
});
