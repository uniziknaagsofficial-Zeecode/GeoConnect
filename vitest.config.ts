import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Each database test boots an in-memory PostgreSQL (PGlite), which takes a moment.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
