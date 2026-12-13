import { afterEach, describe, expect, it } from 'vitest';
import User from '../models/User.model.js';
import Url from '../models/Url.model.js';
import Analytics from '../models/Analytics.model.js';
import { flushClicks } from '../services/click.service.js';
import { signedInAgent, createLink, app, request } from './helpers.js';

afterEach(() => {
  delete process.env.DEMO_EMAIL;
});

describe('signup, login and logout', () => {
  it('signs up, reads the session, logs out and logs back in', async () => {
    const agent = request.agent(app);
    const signup = await agent.post('/api/auth/signup').send({ name: 'Ada', email: 'ada@example.com', password: 'long-password' });
    expect(signup.status).toBe(201);
    expect(signup.body.data).toMatchObject({ name: 'Ada', isDemo: false });

    expect((await agent.get('/api/auth/me')).body.data.email).toBe('ada@example.com');
    expect((await agent.post('/api/auth/logout')).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);

    expect((await agent.post('/api/auth/login').send({ email: 'ada@example.com', password: 'wrong-password' })).status).toBe(401);
    expect((await agent.post('/api/auth/login').send({ email: 'ada@example.com', password: 'long-password' })).status).toBe(200);
  });

  it('rejects missing fields, a duplicate email and a short password', async () => {
    expect((await request(app).post('/api/auth/signup').send({ email: 'x@example.com' })).status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({})).status).toBe(400);
    await request(app).post('/api/auth/signup').send({ name: 'A', email: 'dup@example.com', password: 'long-password' });
    expect((await request(app).post('/api/auth/signup').send({ name: 'B', email: 'dup@example.com', password: 'long-password' })).status).toBe(409);
    expect((await request(app).post('/api/auth/signup').send({ name: 'C', email: 'short@example.com', password: 'short' })).status).toBe(400);
  });
});

describe('demo login', () => {
  it('is unavailable without DEMO_EMAIL', async () => {
    expect((await request(app).post('/api/auth/demo')).status).toBe(404);
  });

  it('signs into the demo account, which can read but not write', async () => {
    process.env.DEMO_EMAIL = 'demo@example.com';
    const demo = await User.create({ name: 'Demo', email: 'demo@example.com', password: 'whatever-password', isDemo: true });
    const link = await Url.create({ userId: demo._id, originalUrl: 'https://example.com', shortCode: 'demo-link' });

    const agent = request.agent(app);
    const res = await agent.post('/api/auth/demo');
    expect(res.status).toBe(200);
    expect(res.body.data.isDemo).toBe(true);

    expect((await agent.get('/api/urls')).status).toBe(200);
    expect((await agent.get(`/api/analytics/${link._id}`)).status).toBe(200);
    for (const call of [
      agent.post('/api/urls').send({ originalUrl: 'https://example.com' }),
      agent.patch(`/api/urls/${link._id}`).send({ isActive: false }),
      agent.patch(`/api/urls/${link._id}/toggle`),
      agent.delete(`/api/urls/${link._id}`),
      agent.delete('/api/auth/me').send({ password: 'whatever-password' }),
    ]) {
      expect((await call).status).toBe(403);
    }
  });

  it('ignores a normal account that has the demo email', async () => {
    process.env.DEMO_EMAIL = 'notdemo@example.com';
    await User.create({ name: 'Real', email: 'notdemo@example.com', password: 'whatever-password' });
    expect((await request(app).post('/api/auth/demo')).status).toBe(404);
  });
});

describe('deleting an account', () => {
  it('needs the password, then removes the user, their links and their clicks', async () => {
    const { agent, user } = await signedInAgent({ password: 'delete-me-please' });
    const link = await createLink(agent, { originalUrl: 'https://example.com', customAlias: 'mine-to-delete' });
    await request(app).get('/r/mine-to-delete').redirects(0);
    await flushClicks();

    expect((await agent.delete('/api/auth/me').send({ password: 'wrong' })).status).toBe(401);
    const res = await agent.delete('/api/auth/me').send({ password: 'delete-me-please' });
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/token=;/);

    expect(await User.countDocuments({ _id: user._id })).toBe(0);
    expect(await Url.countDocuments({ _id: link._id })).toBe(0);
    expect(await Analytics.countDocuments({ urlId: link._id })).toBe(0);
  });
});

describe('session errors', () => {
  it('answers 401 for a tampered token and for a deleted user', async () => {
    expect((await request(app).get('/api/auth/me').set('Cookie', 'token=not-a-jwt')).status).toBe(401);

    const { agent, user } = await signedInAgent();
    await User.deleteOne({ _id: user._id });
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
