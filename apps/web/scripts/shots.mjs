import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = '/var/tmp/tideline/shots';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });

await page.goto('http://localhost:5173/#/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/01-landing.png`, fullPage: true });

await page.goto('http://localhost:5173/#/read', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/02-consent.png`, fullPage: true });

await page.getByRole('button', { name: 'Try with demo signals' }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/03-calibration.png`, fullPage: true });

await page.getByRole('button', { name: /Skip calibration/ }).click();
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/04-reader.png`, fullPage: true });

// let the demo breath scroll for a while
await page.waitForTimeout(6000);
await page.screenshot({ path: `${out}/05-reader-scrolled.png`, fullPage: true });

await page.goto('http://localhost:5173/#/docs/getting-started', { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/06-docs.png`, fullPage: true });

await page.setViewportSize({ width: 375, height: 812 });
await page.goto('http://localhost:5173/#/', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/07-mobile-landing.png`, fullPage: true });

await page.goto('http://localhost:5173/#/read', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Try with demo signals' }).click();
await page.getByRole('button', { name: /Skip calibration/ }).click();
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/08-mobile-reader.png`, fullPage: true });

console.log('done');
await browser.close();
