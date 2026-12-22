import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const IMPACTS = new Set(['serious', 'critical']);

async function audit(page: Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const all = results.violations.map((v) => `${v.impact}:${v.id}(${v.nodes.length})`);
  if (all.length) console.log(`[a11y] ${name}: ${all.join(', ')}`);
  const blocking = results.violations.filter((v) => IMPACTS.has(v.impact ?? ''));
  expect(blocking.map((v) => v.id), `${name} has serious violations`).toEqual([]);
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
  await page.goto('/#/read');
  await page.getByRole('button', { name: 'Try with demo signals' }).click();
  await page.waitForTimeout(700);
  await audit(page, 'calibration');
});

test('reader is accessible', async ({ page }) => {
  await page.goto('/#/read');
  await page.getByRole('button', { name: 'Try with demo signals' }).click();
  await page.getByRole('button', { name: /Skip calibration/ }).click();
  await page.waitForTimeout(1200);
  await audit(page, 'reader');
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(300);
  await audit(page, 'signals panel');
  await page.keyboard.press('KeyD');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await audit(page, 'session recap');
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
