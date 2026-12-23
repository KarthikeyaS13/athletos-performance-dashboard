import { defineConfig, devices } from '@playwright/test';

// Tests the real production build against a real server and a throwaway database: npm run test:e2e
const APP_URL = 'http://localhost:4173';
const API_PORT = '3100';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: APP_URL, channel: 'chrome', contextOptions: { reducedMotion: 'reduce' }, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
  webServer: [
    { command: 'node backend/test/e2eServer.js', url: `http://localhost:${API_PORT}/health`, env: { PORT: API_PORT, FRONTEND_URL: APP_URL } },
    { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: APP_URL, env: { API_PORT } },
  ],
});
