// Takes the landing page and README pictures from the demo: npm run screenshots
// Needs the app running (npm run dev) and Chrome installed.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const APP_URL = process.env.APP_URL ?? 'http://localhost:5173';
const OUTPUT = 'public/screenshots';
const PAGES = { dashboard: '/', analytics: '/analytics', history: '/history', records: '/prs', races: '/races' };

const browser = await chromium.launch({ channel: 'chrome' });
await mkdir(OUTPUT, { recursive: true });
for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await context.addInitScript((name) => localStorage.setItem('athleteos_theme', name), theme);
  const page = await context.newPage();
  await page.goto(`${APP_URL}/demo`);
  await page.getByRole('region', { name: 'Demo' }).waitFor();
  const devtools = await context.newCDPSession(page);

  for (const [name, path] of Object.entries(PAGES)) {
    await page.goto(APP_URL + path);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1800); // charts draw themselves in
    const { data } = await devtools.send('Page.captureScreenshot', { format: 'webp', quality: 82 });
    await writeFile(`${OUTPUT}/${name}-${theme}.webp`, Buffer.from(data, 'base64'));
  }
  await context.close();
}
await browser.close();
