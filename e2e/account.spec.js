import { expect, test } from '@playwright/test';

test('a new athlete signs up, logs a 5K and sees the record and the distance', async ({ page }, { project }) => {
  await page.goto('/signup');
  await page.getByLabel('Email address').fill(`runner-${project.name}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('correct-horse-battery');
  await page.getByLabel('Confirm password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('group', { name: 'Recovery' })).toContainText('Needs 4 weeks');

  await page.getByRole('link', { name: 'Log your first workout' }).click();
  await page.getByLabel('Distance (km)').fill('5');
  await page.getByLabel('Minutes').fill('24');
  await page.getByLabel('Seconds').fill('30');
  await page.getByRole('button', { name: 'Save workout' }).click();
  await expect(page.getByRole('status')).toHaveText('Workout saved.');

  await page.goto('/prs');
  await expect(page.getByText('24:30')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('group', { name: 'Weekly distance' })).toContainText('5 km');
});
