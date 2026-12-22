import { expect, test } from '@playwright/test';

test.describe('hands-free reading flow', () => {
  test('consent → calibration skip → breath scroll → pause → end', async ({ page }) => {
    await page.goto('/#/read');
    await expect(page.getByRole('heading', { name: 'Before we look at you.' })).toBeVisible();

    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await expect(page.getByRole('heading', { name: 'Settle in' })).toBeVisible();

    await page.getByRole('button', { name: /Skip calibration/ }).click();
    const scroll = page.locator('.reader-scroll');
    await expect(scroll).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The quiet channel' })).toBeVisible();

    // Breath simulation: hold "exhale" and watch the page move.
    const before = await scroll.evaluate((el) => el.scrollTop);
    await page.keyboard.down('ArrowDown');
    await page.waitForTimeout(1400);
    await page.keyboard.up('ArrowDown');
    const after = await scroll.evaluate((el) => el.scrollTop);
    expect(after).toBeGreaterThan(before + 60);

    // Pause is reachable without a camera and blocks the page.
    await page.keyboard.press('KeyP');
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeVisible();
    await page.keyboard.press('KeyP');
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeHidden();

    // End returns to consent through the session recap.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Your tide.' })).toBeVisible();
    await expect(page.getByText('Breaths')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('heading', { name: 'Before we look at you.' })).toBeVisible();
  });

  test('the focus ring commits with a blink', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.getByRole('button', { name: /Skip calibration/ }).click();

    const firstLink = page.locator('.reader-scroll .tide-target').first();
    await firstLink.evaluate((el) => {
      const scroller = el.closest('.reader-scroll') as HTMLElement;
      const sr = scroller.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      scroller.scrollTop += r.top - (sr.top + sr.height * 0.35);
    });
    await expect(firstLink).toHaveClass(/is-focused/, { timeout: 10_000 });

    // Freeze the page so the ring cannot drift, then commit with a blink.
    await page.waitForTimeout(550);
    await page.keyboard.press('KeyP');
    // Space is the keyboard stand-in for a blink.
    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { name: 'A field guide to your own tide' })).toBeVisible();

    // Back, then forward again - the forward control is itself a blink target.
    await page.keyboard.press('KeyB');
    await expect(page.getByRole('heading', { name: 'The quiet channel' })).toBeVisible();
    const forward = page.getByRole('button', { name: /Forward/ });
    await expect(forward).toBeVisible();
    await page.keyboard.press('KeyF');
    await expect(page.getByRole('heading', { name: 'A field guide to your own tide' })).toBeVisible();
  });

  test('docs render markdown', async ({ page }) => {
    await page.goto('/#/docs/getting-started');
    await expect(page.getByRole('heading', { name: 'Getting started', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Concepts' })).toBeVisible();
  });

  test('asks for the camera and turns it on', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Use my camera' }).click();
    // Fake camera device in CI + this sandbox; the real browser shows a permission prompt.
    await expect(page.getByText(/Camera on/)).toBeVisible({ timeout: 15_000 });
  });

  test('Space activates a focused button instead of the ring', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.getByRole('button', { name: /Skip calibration/ }).click();
    await page.getByRole('button', { name: 'Pause' }).first().focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeVisible();
  });
});
