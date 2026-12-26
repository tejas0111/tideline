import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ timeout: 90_000 });


async function audit(page: Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const all = results.violations.map((v) => `${v.impact}:${v.id}(${v.nodes.length})`);
  if (all.length) console.log(`[a11y] ${name}: ${all.join(', ')}`);
  expect(all, `${name} has WCAG A/AA violations`).toEqual([]);
}

test('landing is accessible', async ({ page }) => {
  await page.goto('/#/');
  await page.waitForTimeout(700);
  await audit(page, 'landing');
});

test('consent is accessible', async ({ page }) => {
  await page.goto('/#/read');
  await page.waitForTimeout(400);
  await audit(page, 'consent');
});

test('calibration is accessible', async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto('/#/read');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Use my camera' }).click();
  await page.waitForTimeout(900);
  await audit(page, 'calibration');
});

async function enterReader(page: Page) {
  await page.goto('/#/read');
  await page.getByRole('button', { name: 'Try with demo signals' }).click();
  await page.getByRole('button', { name: /Skip calibration/i }).click();
  await page.waitForTimeout(1200);
}

test('reader is accessible', async ({ page }) => {
  await enterReader(page);
  await audit(page, 'reader');
});

test('pause menu is accessible', async ({ page }) => {
  await enterReader(page);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(250);
  await audit(page, 'pause menu');
});

test('signals panel and session recap are accessible', async ({ page }) => {
  await enterReader(page);
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(300);
  await audit(page, 'signals panel');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await audit(page, 'session recap');
});

test('high contrast reader is accessible', async ({ page }) => {
  await enterReader(page);
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('checkbox', { name: /High contrast/ }).check();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await page.waitForTimeout(200);
  await audit(page, 'reader high contrast');
});

test('docs are accessible', async ({ page }) => {
  await page.goto('/#/docs/getting-started');
  await page.waitForTimeout(500);
  await audit(page, 'docs');
});

test('privacy is accessible', async ({ page }) => {
  await page.goto('/#/privacy');
  await page.waitForTimeout(400);
  await audit(page, 'privacy');
});
