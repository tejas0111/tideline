import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('http://localhost:5173/#/read');
await page.getByRole('button', { name: 'Try with demo signals' }).click();
await page.getByRole('button', { name: /Skip calibration/ }).click();
await page.waitForTimeout(800);
for (let i = 0; i < 16; i++) {
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(100);
  const info = await page.evaluate(() => {
    const el = document.querySelector('.reader-scroll');
    const band = { top: el.getBoundingClientRect().top + el.clientHeight * 0.22, bottom: el.getBoundingClientRect().top + el.clientHeight * 0.5 };
    const targets = Array.from(el.querySelectorAll('[data-tide-target]')).map((t) => {
      const r = t.getBoundingClientRect();
      return `${t.dataset.tideId}:${Math.round(r.top)}${t.classList.contains('is-focused') ? '*' : ''}`;
    });
    return `scroll=${Math.round(el.scrollTop)} max=${Math.round(el.scrollHeight - el.clientHeight)} band=${Math.round(band.top)}-${Math.round(band.bottom)} targets=[${targets.join(', ')}]`;
  });
  console.log(i, info);
}
await page.screenshot({ path: '/var/tmp/tideline/shots/debug-1920.png' });
await browser.close();
