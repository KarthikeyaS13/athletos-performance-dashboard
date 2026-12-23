import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PUBLIC = ['/', '/login', '/signup', '/forgot-password', '/privacy'];
const SIGNED_IN = ['/', '/log', '/history', '/nutrition', '/races', '/prs', '/analytics', '/report', '/leaderboard', '/settings'];
const MIN_TARGET = 40;

const check = async (page, path) => {
  await page.goto(path);
  await page.getByRole('heading').first().waitFor();
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect.soft(violations.map((v) => `${path}: ${v.id} ${v.nodes[0].html}`)).toEqual([]);

  const layout = await page.evaluate((min) => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    small: [...document.querySelectorAll('a, button, input, select')]
      .filter((e) => !e.className.includes?.('sr-only') && !e.closest('.recharts-wrapper'))
      .map((e) => ({ name: e.getAttribute('aria-label') || e.textContent || e.name, height: e.getBoundingClientRect().height }))
      .filter(({ height }) => height > 0 && height < min),
  }), MIN_TARGET);
  expect.soft(layout.overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  if (page.viewportSize().width < 700) expect.soft(layout.small, `${path} has small touch targets`).toEqual([]);
};

for (const theme of ['light', 'dark']) {
  test(`every page is accessible in the ${theme} theme`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript((name) => localStorage.setItem('athleteos_theme', name), theme);
    for (const path of PUBLIC) await check(page, path);
    await page.goto('/demo');
    await page.getByRole('region', { name: 'Demo' }).waitFor();
    for (const path of SIGNED_IN) await check(page, path);
  });
}

test('the app can be used from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have no Tab key');
  await page.goto('/demo');
  await page.getByRole('region', { name: 'Demo' }).waitFor();
  await page.goto('/history');
  await page.getByRole('table').waitFor();

  const skip = page.getByRole('link', { name: 'Skip to content' });
  for (let i = 0; i < 5 && !(await skip.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();

  const edit = page.getByRole('button', { name: /^Edit / }).first();
  await edit.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Edit workout' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(edit).toBeFocused();
});
