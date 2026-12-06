import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// Browser tests build and start the app locally against the STAGING Supabase project.
// Values come from the environment (CI) or from .env.e2e.local (local, git-ignored).
if (existsSync('.env.e2e.local')) process.loadEnvFile('.env.e2e.local');

const PRODUCTION_REF = 'bkwqokhkftonodszqsoy';
const supabaseUrl = process.env.E2E_SUPABASE_URL ?? '';
const publishableKey = process.env.E2E_SUPABASE_PUBLISHABLE_KEY ?? '';

if (!supabaseUrl || !publishableKey) {
  throw new Error('Set E2E_SUPABASE_URL and E2E_SUPABASE_PUBLISHABLE_KEY (staging) to run browser tests.');
}
if (supabaseUrl.includes(PRODUCTION_REF)) {
  throw new Error('Refusing to run browser tests against the production Supabase project.');
}

const PORT = 3100;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chrome', testIgnore: 'authed/**', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chrome', testIgnore: 'authed/**', use: { ...devices['Pixel 7'] } },
    // Signed-in tests; skipped without a staging test user. mobile.spec.ts runs on a phone, the rest on desktop.
    { name: 'signed-in', testMatch: 'authed/**/*.spec.ts', testIgnore: 'authed/mobile.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'signed-in-mobile', testMatch: 'authed/mobile.spec.ts', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    // Variables set here win over .env.local, so a local production .env.local is never used.
    env: {
      NEXT_DIST_DIR: '.next-e2e',
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: publishableKey,
      // No server secret in browser tests: admin actions fail closed instead of reaching any database.
      SUPABASE_SERVICE_ROLE_KEY: '',
    },
  },
});
