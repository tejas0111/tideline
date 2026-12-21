import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://localhost:5173/#/read');
await page.getByRole('button', { name: 'Try with demo signals' }).click();
await page.getByRole('button', { name: /Skip calibration/ }).click();
await page.waitForTimeout(600);
await page.locator('.reader-scroll .tide-target').first().evaluate((el) => {
  const scroller = el.closest('.reader-scroll');
  const sr = scroller.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  scroller.scrollTop += r.top - (sr.top + sr.height * 0.35);
});
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(200);
  const info = await page.evaluate(() => {
    const scroller = document.querySelector('.reader-scroll');
    const sr = scroller.getBoundingClientRect();
    return Array.from(scroller.querySelectorAll('[data-tide-target]')).map((t) => {
      const r = t.getBoundingClientRect();
      return `${t.dataset.tideId} top=${Math.round(r.top)} cls="${t.className}"`;
    }).join(' | ') + `  [band ${Math.round(sr.top + sr.height * 0.22)}-${Math.round(sr.top + sr.height * 0.5)}] scroll=${Math.round(scroller.scrollTop)}`;
  });
  console.log(i, info);
}
await browser.close();
