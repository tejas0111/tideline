import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const rawDir = '/var/tmp/tideline/video/raw';
mkdirSync(rawDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
});
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: rawDir, size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();

const start = Date.now();
const markers = [];
const mark = (name) => markers.push({ name, t: (Date.now() - start) / 1000 });

await page.goto('http://localhost:5173/#/read', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
mark('consent');

await page.getByRole('button', { name: 'Try with demo signals' }).click();
await page.waitForTimeout(3000);
mark('calibration');
await page.waitForTimeout(1500);

await page.getByRole('button', { name: /Skip calibration/ }).click();
await page.waitForTimeout(3500);
mark('reader');

await page.keyboard.down('ArrowDown');
await page.waitForTimeout(2200);
await page.keyboard.up('ArrowDown');
await page.waitForTimeout(700);
mark('scrolled');

// Step forward until the ring lands on a target, then stop.
let ringed = false;
for (let i = 0; i < 40 && !ringed; i++) {
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(80);
  ringed = (await page.locator('.reader-scroll .tide-target.is-focused').count()) > 0;
}
if (!ringed) throw new Error('ring never appeared');
await page.waitForTimeout(900);
mark('ring-armed');
await page.keyboard.press('Space');
await page.waitForTimeout(2800);
mark('opened');

await page.keyboard.down('ArrowDown');
await page.waitForTimeout(3500);
await page.keyboard.up('ArrowDown');
await page.waitForTimeout(600);
mark('second-page');

await page.keyboard.press('KeyS');
await page.waitForTimeout(1800);
mark('back');

await page.keyboard.press('KeyP');
await page.waitForTimeout(2200);
mark('paused');
await page.keyboard.press('KeyP');
await page.waitForTimeout(1800);
mark('resumed');

await page.keyboard.down('ArrowDown');
await page.waitForTimeout(2500);
await page.keyboard.up('ArrowDown');
await page.waitForTimeout(800);
mark('end');

const video = page.video();
await context.close();
await browser.close();
const path = await video.path();
writeFileSync('/var/tmp/tideline/video/markers.json', JSON.stringify({ video: path, markers }, null, 2));
console.log(JSON.stringify({ video: path, markers }, null, 2));
