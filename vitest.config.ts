import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: [
      'src/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
      'supabase/functions/**/*.test.ts',
    ],
    clearMocks: true,
    restoreMocks: true,
    // Bound jsdom fan-out to avoid CPU oversubscription and CI timeout flakes.
    maxWorkers: 4,
    // A `*ByRole(..., { name })` evaluation computes accessible names across the
    // tree and costs seconds on a slow jsdom host. With four workers competing,
    // the 5000 ms default cut tests off mid-wait. See `asyncUtilTimeout` in
    // `src/test/setup.ts`, which is deliberately lower than this.
    testTimeout: 30_000,
  },
});
