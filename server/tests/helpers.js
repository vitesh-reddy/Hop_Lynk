import request from 'supertest';
import app from '../app.js';

let counter = 0;

/**
 * Signs up a new user and returns a supertest agent that holds their cookie.
 */
export const signedInAgent = async (overrides = {}) => {
  counter += 1;
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/signup').send({
    name: 'Test User',
    email: `user${counter}-${Date.now()}@example.com`,
    password: 'correct-horse-battery',
    ...overrides,
  });
  return { agent, user: res.body.data };
};

export const createLink = async (agent, body) => {
  const res = await agent.post('/api/urls').send(body);
  return res.body.data;
};

export { app, request };
