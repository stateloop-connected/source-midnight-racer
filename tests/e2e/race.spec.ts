import { expect, test } from '@playwright/test';

test('production route renders the road and accepts race controls', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await page.getByRole('button', { name: 'Play →' }).click();
  await page.getByRole('button', { name: 'Quick Race' }).click();
  await page.getByRole('button', { name: 'Start race' }).click();
  await expect(page.locator('[data-hud=speed]')).toHaveText('000');
  if (isMobile) await expect(page.getByRole('button', { name: 'Accelerate' })).toBeVisible();
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('[data-hud=speed]')).not.toHaveText('000', { timeout: 6500 });
  await page.keyboard.up('ArrowUp');
  await page.getByRole('button', { name: 'Pause race' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  expect(errors).toEqual([]);
});
