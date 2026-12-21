import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://localhost:5173/#/read');
await page.getByRole('button', { name: 'Try with demo signals' }).click();
await page.getByRole('button', { name: /Skip calibration/ }).click();
await page.waitForTimeout(600);
const first = page.locator('.reader-scroll .tide-target').first();
await first.evaluate((el) => el.scrollIntoView({ block: 'center' }));
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const scroller = document.querySelector('.reader-scroll');
  const sr = scroller.getBoundingClientRect();
  const targets = Array.from(scroller.querySelectorAll('[data-tide-target]'));
  return {
    scroller: { top: sr.top, height: sr.height },
    targets: targets.map((t) => {
      const r = t.getBoundingClientRect();
      return { text: (t.textContent ?? '').slice(0, 28), id: t.dataset.tideId, cls: t.className, top: Math.round(r.top), height: Math.round(r.height) };
    }),
  };
});
console.log(JSON.stringify(info, null, 2));
await page.screenshot({ path: '/var/tmp/tideline/shots/debug-focus.png' });
await browser.close();
