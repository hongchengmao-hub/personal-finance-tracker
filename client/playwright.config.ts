// Playwright settings for the end-to-end tests in e2e/.
//
// The tests drive a real browser against the real app: Vite serving the React app,
// the Express API, and a Postgres database. To avoid clashing with `npm run dev`,
// they use their own ports and their own database (finance_tracker_e2e).
import { defineConfig, devices } from '@playwright/test';

const API_PORT = 4100;
const WEB_PORT = 5180;
const isCI = Boolean(process.env.CI);

const e2eDatabaseUrl =
  process.env.DATABASE_URL_E2E ?? 'postgresql://finance:finance@localhost:5432/finance_tracker_e2e';

export default defineConfig({
  testDir: 'e2e',
  // Every test signs up its own user, so tests can run at the same time.
  fullyParallel: true,
  // A stray test.only() would silently skip every other test in CI.
  forbidOnly: isCI,
  // One retry in CI, with a trace recorded on that retry, so a flaky test can be
  // investigated instead of just failing the build. Locally, fail straight away.
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  // Playwright starts both servers, waits until each URL answers, and stops them after.
  webServer: [
    {
      // Bring the e2e database up to date (Prisma creates it if missing), then start
      // the API without watch mode.
      command: 'npx prisma migrate deploy && npx tsx src/server.ts',
      cwd: '../server',
      url: `http://localhost:${API_PORT}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        // "test" turns off rate limiting: these tests sign up many users from one IP.
        NODE_ENV: 'test',
        PORT: String(API_PORT),
        DATABASE_URL: e2eDatabaseUrl,
        CLIENT_ORIGIN: `http://localhost:${WEB_PORT}`,
        JWT_SECRET: 'e2e-only-secret-that-is-at-least-32-characters-long',
        // The e2e tests don't use the assistant, so Google is never called.
        GEMINI_API_KEY: 'e2e-fake-key',
        GEMINI_MODEL: 'e2e-fake-model',
        LOG_LEVEL: 'warn',
      },
    },
    {
      // The production build, not the dev server: the dev server compiles each page the
      // first time it's opened, which can be slow enough to make tests time out at random.
      // Testing the build is also closer to what real users get.
      command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      // Vite forwards /api to this API instead of the dev one on port 4000.
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
    },
  ],
});
