import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// Recharts' ResponsiveContainer measures itself with ResizeObserver, which jsdom lacks
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
