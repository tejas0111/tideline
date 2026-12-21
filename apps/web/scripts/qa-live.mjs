import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const base = 'http://localhost:4173/';
await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(800);
const video = await page.evaluate(() => {
  const v = document.querySelector('video');
  return v ? { src: v.currentSrc, readyState: v.readyState, error: v.error?.code ?? null, poster: v.poster } : null;
});
await page.locator('#demo-video').scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
await page.screenshot({ path: '/var/tmp/tideline/shots/qa-video-section.png' });

await page.goto(`${base}#/docs/getting-started`, { waitUntil: 'domcontentloaded' });
const docsTitle = await page.locator('.prose h1').first().textContent();
await page.goto(`${base}#/privacy`, { waitUntil: 'domcontentloaded' });
const privacyTitle = await page.locator('.prose h1').first().textContent();
await page.goto(`${base}#/read`, { waitUntil: 'domcontentloaded' });
const consent = await page.locator('h1').first().textContent();

console.log(JSON.stringify({ video, docsTitle, privacyTitle, consent, consoleErrors: errors }, null, 2));
await browser.close();
