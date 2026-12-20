import { defineConfig, devices } from '@playwright/test';

const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5179);
const API_PORT = Number(process.env.E2E_API_PORT ?? 5099);
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${WEB_PORT}`;
const API_URL = process.env.PLAYWRIGHT_API_URL ?? `http://127.0.0.1:${API_PORT}`;
const USE_EXTERNAL_SERVER = Boolean(process.env.PLAYWRIGHT_BASE_URL);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: BASE_URL,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    ...(process.env.E2E_ALL_BROWSERS === '1'
      ? [
          {
            name: 'firefox',
            use: { ...devices['Desktop Firefox'] },
          },
          {
            name: 'webkit',
            use: { ...devices['Desktop Safari'] },
          },
        ]
      : []),
  ],
  webServer: USE_EXTERNAL_SERVER
    ? undefined
    : [
        {
          command: 'npm exec -w server -- tsx ../e2e/helpers/testServer.ts',
          url: `${API_URL}/api/health`,
          timeout: 60_000,
          reuseExistingServer: !process.env.CI,
          env: {
            NODE_ENV: 'test',
            PORT: String(API_PORT),
            APP_URL: BASE_URL,
            API_URL,
            ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? 'pavankumarparitala2580@gmail.com',
          },
        },
        {
          command: `npm run dev -w client -- --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
          url: BASE_URL,
          timeout: 60_000,
          reuseExistingServer: !process.env.CI,
          env: {
            VITE_API_URL: API_URL,
            VITE_GOOGLE_CLIENT_ID: process.env.VITE_GOOGLE_CLIENT_ID ?? 'test-google-client-id.apps.googleusercontent.com',
          },
        },
      ],
});
