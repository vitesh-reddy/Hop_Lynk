import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: './tests/globalSetup.js',
    setupFiles: ['./tests/setup.js'],
    testTimeout: 20000,
    hookTimeout: 60000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-hmac',
      RATE_LIMIT_MAX: '100000',
      AUTH_RATE_LIMIT_MAX: '100000',
      REDIRECT_RATE_LIMIT_MAX: '100000',
      UNLOCK_RATE_LIMIT_MAX: '100000',
    },
    coverage: {
      provider: 'v8',
      include: ['app.js', 'server.js', 'config/**', 'controllers/**', 'middleware/**', 'models/**', 'routes/**', 'services/**', 'utils/**'],
      reporter: ['text', 'json-summary'],
    },
  },
});
