import { defineConfig } from '@playwright/test';

const preview = process.env.PLAYWRIGHT_BASE_URL?.trim();
const baseURL = preview || 'http://127.0.0.1:34392';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL,
    browserName: 'chromium',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: preview ? undefined : {
    command: 'npm run build && npm start -- --hostname 127.0.0.1 --port 34392',
    url: baseURL,
    timeout: 120_000,
    env: { ATTENDANCE_QR_ORIGIN: baseURL, ATTENDANCE_HTTPS_DEV: '0' },
  },
});
