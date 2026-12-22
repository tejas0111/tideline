import { expect, test } from '@playwright/test';

test.describe('hands-free reading flow', () => {
  test('consent → calibration skip → breath scroll → pause → end', async ({ page }) => {
    await page.goto('/#/read');
    await expect(page.getByRole('heading', { name: 'Before we look at you.' })).toBeVisible();

    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    const scroll = page.locator('.reader-scroll');
    await expect(scroll).toBeVisible();
    await expect(page.getByRole('heading', { name: 'The quiet channel' })).toBeVisible();

    // Breath simulation: hold "exhale" and watch the page move.
    const before = await scroll.evaluate((el) => el.scrollTop);
    await page.keyboard.down('ArrowDown');
    await expect
      .poll(() => scroll.evaluate((el) => el.scrollTop), { timeout: 8000 })
      .toBeGreaterThan(before + 30);
    await page.keyboard.up('ArrowDown');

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

  test('the focus ring tracks the reading band', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();

    const firstLink = page.locator('.reader-scroll .tide-target').first();
    await firstLink.evaluate((el) => {
      const scroller = el.closest('.reader-scroll') as HTMLElement;
      const sr = scroller.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      scroller.scrollTop += r.top - (sr.top + sr.height * 0.35);
    });
    const focused = page.locator('.reader-scroll .tide-target.is-focused').first();
    await expect(focused).toBeVisible({ timeout: 10_000 });
    expect(await focused.getAttribute('data-tide-id')).toBeTruthy();

    // Commit the armed ring. The link may open a new tab, so assert the
    // app's own acknowledgement rather than navigation.
    await expect(page.locator('.reader-scroll .tide-target.is-armed').first()).toBeVisible({ timeout: 25_000 });
    await page.keyboard.press('Space');
    await expect(page.getByRole('status').filter({ hasText: 'Opened' }).first()).toBeVisible({ timeout: 5_000 });
  });

  test('a real demo blink commits the armed ring', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.waitForTimeout(1200);
    await page.locator('.reader-scroll .tide-target').first().evaluate((el) => {
      const scroller = el.closest('.reader-scroll');
      if (!scroller) return;
      const sr = scroller.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      scroller.scrollTop += r.top - (sr.top + sr.height * 0.35);
    });
    await expect(page.locator('.reader-scroll .tide-target.is-armed').first()).toBeVisible({ timeout: 25_000 });
    // No input: the demo's own blink must commit the armed ring.
    await expect(page.getByRole('status').filter({ hasText: 'Opened' }).first()).toBeVisible({ timeout: 40_000 });
  });

  test('docs render markdown', async ({ page }) => {
    await page.goto('/#/docs/getting-started');
    await expect(page.getByRole('heading', { name: 'Getting started', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Concepts' })).toBeVisible();
  });

  test('asks for the camera and turns it on', async ({ page }) => {
    test.setTimeout(75_000);
    await page.goto('/#/read');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Use my camera' }).click();
    // Fake camera device in CI + this sandbox; the real browser shows a permission prompt.
    await expect(page.getByText(/Camera on/)).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.camera-preview video')).toBeVisible();
    // With no Presage key the bridge is replaying: the UI must say so even
    // though the camera itself is on.
    await expect(page.getByText(/demo signal/i)).toBeVisible();
    // Frames really reached the calibration (this failed once when the counter
    // was declared but never incremented).
    await expect(page.getByRole('heading', { name: 'Your tide is set.' })).toBeVisible({ timeout: 35_000 });
    // Setup is dwellable too: exactly one calibration control holds the ring.
    await expect(page.locator('.calibration [data-tide-target].is-focused')).toHaveCount(1, { timeout: 5_000 });
  });

  test('Space activates a focused button instead of the ring', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.getByRole('button', { name: 'Pause' }).first().focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeVisible();
  });

  test('the pause menu reaches reading settings hands-free', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.waitForTimeout(1200);
    await page.keyboard.press('KeyP');
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeVisible();
    // Resume, then settings.
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(900);
    await page.keyboard.press('Space');
    await expect(page.getByRole('dialog', { name: 'Reading settings' })).toBeVisible();
  });

  test('consent can be scanned with a single switch', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Hands-free setup' }).click();
    // The scan moves focus itself; Space is the whole switch.
    const box = page.getByRole('checkbox');
    await expect(box).toBeFocused({ timeout: 5_000 });
    await page.keyboard.press('Space');
    await expect(box).toBeChecked();
    // It keeps advancing on its own to the next control.
    await expect(page.getByRole('button', { name: 'Use my camera' })).toBeFocused({ timeout: 6_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Hands-free setup' })).toBeVisible();
  });

  test('the demo arms the dwell ring', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.waitForTimeout(1200);
    await page.locator('.reader-scroll .tide-target').first().evaluate((el) => {
      const scroller = el.closest('.reader-scroll');
      if (!scroller) return;
      const sr = scroller.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      scroller.scrollTop += r.top - (sr.top + sr.height * 0.35);
    });
    // The ring must fill and stay armed: the defining gesture has to be
    // demonstrable in the only mode a hosted judge can try.
    await expect(page.locator('.reader-scroll .tide-target.is-armed').first()).toBeVisible({ timeout: 25_000 });
  });

  test('dialogs trap focus and close on Escape', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.getByRole('button', { name: 'Settings' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Reading settings' });
    await expect(sheet).toBeVisible();
    for (let i = 0; i < 18; i++) await page.keyboard.press('Tab');
    const trapped = await page.evaluate(() => {
      const dialog = document.querySelector('.settings-sheet');
      return dialog ? dialog.contains(document.activeElement) : false;
    });
    expect(trapped).toBe(true);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    // Escape must not have opened the recap behind the dialog.
    await expect(page.getByRole('heading', { name: 'Your tide.' })).toBeHidden();
  });

  test('the pause menu is operable without hands', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.keyboard.press('KeyP');
    const resume = page.getByRole('menuitem', { name: /Resume reading/ });
    const end = page.getByRole('menuitem', { name: /End session/ });
    await expect(resume).toHaveClass(/is-active/);
    // Walk to the last item, whatever the menu holds, so adding items never breaks this.
    const items = await page.getByRole('menuitem').count();
    for (let i = 0; i < items - 1; i++) await page.keyboard.press('ArrowDown');
    await expect(end).toHaveClass(/is-active/);
    // A choice needs a moment to arm after the selection moves.
    await page.waitForTimeout(900);
    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { name: 'Your tide.' })).toBeVisible();
    // Read again must leave the session unpaused.
    await page.getByRole('button', { name: 'Read again' }).click();
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeHidden();
  });

  test('the recap can be scanned and keeps the chart', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.waitForTimeout(1500);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Your tide.' })).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('tideline-session.svg');
  });

  test('a sheet hands dwell to its own controls', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.waitForTimeout(1500);
    await page.keyboard.press('KeyD');
    const close = page.getByRole('button', { name: 'Close signal detail' });
    await expect(close).toBeVisible();
    // The article links behind the sheet must not be dwell targets any more.
    await expect(close).toHaveAttribute('data-tide-id', 'sheet-0', { timeout: 5000 });
    await expect(close).toHaveClass(/is-focused/, { timeout: 5000 });
    await page.keyboard.press('KeyD');
    await expect(close).toBeHidden();
  });
});
