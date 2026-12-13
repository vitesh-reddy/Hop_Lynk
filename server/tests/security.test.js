import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

afterEach(() => {
  delete process.env.CLIENT_URL;
  process.env.RATE_LIMIT_MAX = '100000';
  process.env.REDIRECT_RATE_LIMIT_MAX = '100000';
});

// Limits and CORS are read when the app is built, so each test builds a fresh one
const loadApp = async () => {
  vi.resetModules();
  mongoose.deleteModel(/.+/);
  const { default: app } = await import('../app.js');
  const { default: request } = await import('supertest');
  return { app, request };
};

describe('CORS', () => {
  it('sends no CORS headers when CLIENT_URL is unset', async () => {
    const { app, request } = await loadApp();
    const res = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows only CLIENT_URL, with credentials', async () => {
    process.env.CLIENT_URL = 'https://app.example.com';
    const { app, request } = await loadApp();
    const res = await request(app).get('/health').set('Origin', 'https://app.example.com');
    expect(res.headers['access-control-allow-origin']).toBe('https://app.example.com');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('rate limits', () => {
  it('leaves short links out of the global limit and gives them their own', async () => {
    process.env.RATE_LIMIT_MAX = '2';
    process.env.REDIRECT_RATE_LIMIT_MAX = '3';
    const { app, request } = await loadApp();

    const redirects = [];
    for (let i = 0; i < 4; i += 1) redirects.push((await request(app).get('/r/anything').redirects(0)).status);
    expect(redirects).toEqual([302, 302, 302, 429]);

    const api = [];
    for (let i = 0; i < 3; i += 1) api.push((await request(app).get('/health')).status);
    expect(api).toEqual([200, 200, 429]);
  });

  it('limits password guesses per link', async () => {
    process.env.UNLOCK_RATE_LIMIT_MAX = '1';
    const { app, request } = await loadApp();
    expect((await request(app).post('/api/public/links/a/unlock')).status).toBe(404);
    expect((await request(app).post('/api/public/links/a/unlock')).status).toBe(429);
    expect((await request(app).post('/api/public/links/b/unlock')).status).toBe(404);
    process.env.UNLOCK_RATE_LIMIT_MAX = '100000';
  });

  it('does not count session checks against the login limit', async () => {
    process.env.AUTH_RATE_LIMIT_MAX = '2';
    const { app, request } = await loadApp();
    const statuses = [];
    for (let i = 0; i < 4; i += 1) statuses.push((await request(app).get('/api/auth/me')).status);
    expect(statuses).toEqual([401, 401, 401, 401]);
    const logins = [];
    for (let i = 0; i < 3; i += 1) logins.push((await request(app).post('/api/auth/login').send({})).status);
    expect(logins).toEqual([400, 400, 429]);
    process.env.AUTH_RATE_LIMIT_MAX = '100000';
  });
});

describe('unknown routes', () => {
  it('answers 404 JSON for an unknown API path and for other paths outside production', async () => {
    const { app, request } = await loadApp();
    expect((await request(app).get('/api/nope')).status).toBe(404);
    expect((await request(app).get('/nope')).status).toBe(404);
  });
});
