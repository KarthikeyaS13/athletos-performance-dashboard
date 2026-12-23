import { expect, test } from '@playwright/test';

test('opens without a connection, says so, and has kept nothing personal', async ({ page, context }) => {
  await page.goto('/demo');
  await expect(page.getByRole('region', { name: 'Demo' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // from here the service worker is in charge
  await expect(page.getByRole('region', { name: 'Demo' })).toBeVisible();

  const stored = await page.evaluate(async () => {
    const caches_ = await Promise.all((await caches.keys()).map((name) => caches.open(name)));
    return (await Promise.all(caches_.map((cache) => cache.keys()))).flat().map((request) => new URL(request.url).pathname);
  });
  expect(stored).toContain('/');
  expect(stored.filter((path) => path.startsWith('/api'))).toEqual([]);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: "We can't reach AthleteOS" })).toBeVisible();

  await context.setOffline(false); // the page notices by itself
  await expect(page.getByRole('region', { name: 'Demo' })).toBeVisible();
});
