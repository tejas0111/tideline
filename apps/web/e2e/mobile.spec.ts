import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe.configure({ timeout: 90_000 });

// The reader has to work at phone width, not just look right in a screenshot.
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('mobile reader has no horizontal overflow and still scrolls by breath input', async ({ page }) => {
  await page.goto('/#/read');
  await page.getByRole('button', { name: 'Try with demo signals' }).click();
  await page.getByRole('button', { name: /Skip calibration/i }).click();
  await page.waitForTimeout(1200);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  const scroll = page.locator('.reader-scroll');
  const before = await scroll.evaluate((el) => el.scrollTop);
  await page.keyboard.down('ArrowDown');
  await expect.poll(() => scroll.evaluate((el) => el.scrollTop), { timeout: 8000 }).toBeGreaterThan(before + 20);
  await page.keyboard.up('ArrowDown');

  await expect(page.locator('.hud')).toBeVisible();
  await page.keyboard.press('KeyP');
  await expect(page.getByRole('menuitem', { name: /Resume reading/ })).toBeVisible();
});

test('mobile reader passes WCAG A/AA audits', async ({ page }) => {
  await page.goto('/#/read');
  await page.getByRole('button', { name: 'Try with demo signals' }).click();
  await page.getByRole('button', { name: /Skip calibration/i }).click();
  await page.waitForTimeout(1000);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations.map((v) => `${v.impact}:${v.id}`)).toEqual([]);
});
