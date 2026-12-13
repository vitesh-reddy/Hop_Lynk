import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../src/services/api.js';
import { useAuthStore } from '../src/store/authStore.js';
import { httpError } from './helpers.jsx';

const realAdapter = api.defaults.adapter;

// Every request fails as given, without touching the network
const failWith = (error) => {
  api.defaults.adapter = (config) => Promise.reject(Object.assign(error, { config }));
};

// Puts the visitor on a page; the interceptor reads and sets window.location
const visit = (pathname) => {
  const location = { pathname, href: `http://localhost${pathname}` };
  vi.stubGlobal('location', location);
  return location;
};

describe('401 interceptor', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { name: 'Alex Morgan' }, isAuthenticated: true, isLoading: false });
  });

  afterEach(() => {
    api.defaults.adapter = realAdapter;
  });

  it.each(['/dashboard', '/profile', '/analytics/6b1d'])('signs out and sends a visitor on %s to /login', async (pathname) => {
    const location = visit(pathname);
    failWith(httpError(401));

    await expect(api.get('/api/urls')).rejects.toThrow('401');
    expect(location.href).toBe('/login');
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it.each(['/', '/login', '/signup', '/unlock/launch', '/analytics'])('signs out but leaves a visitor on %s where they are', async (pathname) => {
    const location = visit(pathname);
    failWith(httpError(401));

    await expect(api.get('/api/auth/me')).rejects.toThrow('401');
    expect(location.href).toBe(`http://localhost${pathname}`);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('keeps the session when a password check answers 401', async () => {
    const location = visit('/profile');
    failWith(httpError(401));

    await expect(api.delete('/api/auth/me', { data: { password: 'wrong' }, passwordCheck: true })).rejects.toThrow('401');
    expect(location.href).toBe('http://localhost/profile');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('leaves the session alone for other errors and for requests with no response', async () => {
    const location = visit('/dashboard');

    failWith(httpError(500));
    await expect(api.get('/api/urls')).rejects.toThrow('500');

    failWith(new Error('Network Error'));
    await expect(api.get('/api/urls')).rejects.toThrow('Network Error');

    expect(location.href).toBe('http://localhost/dashboard');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });
});
