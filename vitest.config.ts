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
  },
});
