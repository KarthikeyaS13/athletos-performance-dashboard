import { expect, test } from '@playwright/test';

test('a visitor reaches the demo in one click, cannot change it, and gets back out', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('img', { name: /sample data/i }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Open the live demo' }).first().click();

  const banner = page.getByRole('region', { name: 'Demo' });
  await expect(banner).toContainText('sample data');
  await expect(page.getByRole('group', { name: 'Weekly distance' })).toContainText(/[1-9]\d* km/);

  await page.goto('/races');
  await page.getByRole('button', { name: /^Delete / }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(/demo/i);
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

  await banner.getByRole('button', { name: 'Exit demo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Know when to push');
});

test('the demo link can be shared', async ({ page }) => {
  await page.goto('/demo');
  await expect(page.getByRole('region', { name: 'Demo' })).toBeVisible();
});
