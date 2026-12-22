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

  test('the focus ring commits with a blink', async ({ page }) => {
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

    // The ring may be on any link in the band depending on scroll timing, so
    // assert against the target that is actually focused.
    const label = (await focused.innerText()).toLowerCase();
    const expected = label.includes('field guide')
      ? 'A field guide to your own tide'
      : label.includes('ring')
        ? 'What the ring means'
        : 'The quiet channel';

    const snapshot = () =>
      page.evaluate(() => ({
        focused: document.querySelector('.reader-scroll .tide-target.is-focused')?.getAttribute('data-tide-id') ?? null,
        hud: document.querySelector('.hud-message')?.textContent ?? null,
        heading: document.querySelector('.article-head h1')?.textContent ?? null,
        active: document.activeElement?.tagName ?? null,
      }));
    console.log('before Space', JSON.stringify(await snapshot()));
    // Space is the keyboard stand-in for a blink. Do not pause first: the
    // pause menu would intercept Space. The status line is the deterministic
    // proof that the ring committed, whichever target it was on.
    await page.keyboard.press('Space');
    await page.waitForTimeout(700);
    console.log('after Space', JSON.stringify(await snapshot()));
    console.log('probe', JSON.stringify(await page.evaluate(() => ({ ...document.body.dataset }))));
    await expect(page.locator('.hud-message')).toContainText('Opened');
    if (expected !== 'The quiet channel') {
      await expect(page.getByRole('heading', { name: expected })).toBeVisible();
    }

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
  });

  test('Space activates a focused button instead of the ring', async ({ page }) => {
    await page.goto('/#/read');
    await page.getByRole('button', { name: 'Try with demo signals' }).click();
    await page.getByRole('button', { name: 'Pause' }).first().focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeVisible();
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
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
    await expect(end).toHaveClass(/is-active/);
    // A choice needs a moment to arm after the selection moves.
    await page.waitForTimeout(900);
    await page.keyboard.press('Space');
    await expect(page.getByRole('heading', { name: 'Your tide.' })).toBeVisible();
    // Read again must leave the session unpaused.
    await page.getByRole('button', { name: 'Read again' }).click();
    await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeHidden();
  });
});
