import { execSync } from 'node:child_process';
import { defineConfig, devices } from '@playwright/test';

function localSupabaseEnvironment(): Record<string, string> {
  const output = execSync('npx supabase status --output env', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });

  return Object.fromEntries(
    output
      .split(/\r?\n/)
      .map((line) => line.match(/^([A-Z_]+)="(.*)"$/))
      .filter((match): match is RegExpMatchArray => Boolean(match))
      .map((match) => [match[1], match[2]]),
  );
}

const supabase = localSupabaseEnvironment();
const runId =
  process.env.E2E_RUN_ID ??
  `${Date.now().toString(36)}-${process.pid.toString(36)}`;

process.env.VITE_SUPABASE_URL = supabase.API_URL;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY =
  supabase.PUBLISHABLE_KEY ?? supabase.ANON_KEY;
process.env.E2E_SUPABASE_URL = supabase.API_URL;
process.env.E2E_SUPABASE_PUBLISHABLE_KEY =
  supabase.PUBLISHABLE_KEY ?? supabase.ANON_KEY;
process.env.E2E_SUPABASE_SERVICE_ROLE_KEY = supabase.SERVICE_ROLE_KEY;
process.env.E2E_RUN_ID = runId;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'chromium',
      testIgnore: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
  ],
});
