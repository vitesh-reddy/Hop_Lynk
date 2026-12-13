import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  // Empty string → relative URLs → Vite proxy handles routing in dev.
  // Set VITE_API_URL to the production API origin (e.g. https://api.example.com).
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Pages that need a signed-in user. A 401 anywhere else, such as the landing
// page asking whether anyone is signed in, leaves the visitor where they are.
const isProtectedPage = (pathname) =>
  pathname === '/dashboard' || pathname === '/profile' || pathname.startsWith('/analytics/');

// Response interceptor — handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A request sent with passwordCheck gets 401 for a wrong password, not a lost session
    if (error.response?.status === 401 && !error.config?.passwordCheck) {
      // Clear auth state, and redirect to login from a page that needs it
      useAuthStore.getState().clearAuth();
      if (isProtectedPage(window.location.pathname)) {
        console.debug('[api] 401 on a protected page, redirecting to /login'); // remove later
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
