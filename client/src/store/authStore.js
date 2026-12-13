import { create } from 'zustand';
import api from '../services/api';

export const useAuthStore = create((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true, // true on mount until checkAuth resolves

  checkAuth: async () => {
    try {
      set({ isLoading: true });
      const { data } = await api.get('/api/auth/me');
      set({ user: data.data, isAuthenticated: true, isLoading: false });
    } catch {
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  login: async (credentials) => {
    const { data } = await api.post('/api/auth/login', credentials);
    set({ user: data.data, isAuthenticated: true });
    return data;
  },

  signup: async (userData) => {
    const { data } = await api.post('/api/auth/signup', userData);
    set({ user: data.data, isAuthenticated: true });
    return data;
  },

  // Signs in to the shared, read-only demo account
  demoLogin: async () => {
    const { data } = await api.post('/api/auth/demo');
    console.debug('[auth] demo login, isDemo =', data.data?.isDemo); // remove later
    set({ user: data.data, isAuthenticated: true });
    return data;
  },

  logout: async () => {
    await api.post('/api/auth/logout');
    set({ user: null, isAuthenticated: false });
  },

  // The password is checked again, so a wrong one answers 401 without ending the session
  deleteAccount: async (password) => {
    await api.delete('/api/auth/me', { data: { password }, passwordCheck: true });
    console.debug('[auth] account deleted, clearing auth'); // remove later
    set({ user: null, isAuthenticated: false });
  },

  clearAuth: () => {
    set({ user: null, isAuthenticated: false, isLoading: false });
  },
}));
