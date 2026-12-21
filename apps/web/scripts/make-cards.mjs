import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';

const out = '/var/tmp/tideline/video/cards';
mkdirSync(out, { recursive: true });

const font = (path) => `data:font/woff2;base64,${readFileSync(path).toString('base64')}`;
const base = '/var/tmp/tideline/apps/web/node_modules';
const fraunces = font(`${base}/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2`);
const newsreader = font(`${base}/@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2`);
const plex = font(`${base}/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2`);

const wave = `<svg class="wave" viewBox="0 0 220 44" aria-hidden="true"><path d="M2 30c22-28 38-28 60 0s44 28 70 0 36-18 46-8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="186" cy="14" r="6" fill="#B4472C"/></svg>`;

const breathPath = (() => {
  const pts = [];
  for (let i = 0; i <= 200; i++) {
    const x = (i / 200) * 1640;
    const amp = 92 * (1 - (i / 200) * 0.35);
    const y = 130 - amp * Math.sin((i / 200) * Math.PI * 4);
    pts.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M 0 130 ${pts.join(' ')}`;
})();

const css = `
@font-face { font-family: 'Fraunces'; src: url(${fraunces}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'Newsreader'; src: url(${newsreader}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'Plex'; src: url(${plex}) format('woff2'); }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { width: 1920px; height: 1080px; background: #F3EFE6; color: #191B1E; font-family: 'Newsreader', Georgia, serif; padding: 92px 120px 84px; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; }
body.dark { background: #191B1E; color: #F3EFE6; }
.top { display: flex; justify-content: space-between; font-family: 'Plex', monospace; font-size: 21px; letter-spacing: .18em; text-transform: uppercase; color: #55554F; }
.dark .top { color: #B9B4A8; }
.eyebrow { font-family: 'Plex', monospace; font-size: 23px; letter-spacing: .2em; text-transform: uppercase; color: #12525E; margin-bottom: 34px; }
.dark .eyebrow { color: #8FC3C9; }
h1 { font-family: 'Fraunces', Georgia, serif; font-weight: 500; font-size: 124px; line-height: .97; letter-spacing: -.045em; max-width: 16ch; }
h1 em { font-style: italic; color: #12525E; }
.dark h1 { color: #F3EFE6; }
.bottom { display: flex; justify-content: space-between; align-items: end; gap: 40px; }
.mono { font-family: 'Plex', monospace; font-size: 22px; letter-spacing: .08em; text-transform: uppercase; color: #55554F; }
.dark .mono { color: #B9B4A8; }
.wave { width: 200px; height: 40px; color: #12525E; }
.rule { height: 1px; background: #C9B99E; margin-top: 22px; }
.rows { list-style: none; border-bottom: 1px solid #C9B99E; }
.rows li { display: flex; justify-content: space-between; align-items: baseline; gap: 40px; padding: 30px 0; border-top: 1px solid #C9B99E; }
.rows .label { font-family: 'Fraunces', serif; font-size: 58px; letter-spacing: -.03em; }
.rows .desc { font-size: 34px; color: #55554F; }
.kicker { font-family: 'Fraunces', serif; font-size: 56px; letter-spacing: -.03em; color: #12525E; }
.breath { width: 100%; height: 260px; margin-top: 54px; }
.axis { display: flex; justify-content: space-between; font-family: 'Plex', monospace; font-size: 22px; letter-spacing: .12em; text-transform: uppercase; color: #55554F; }
.code-title { font-family: 'Plex', monospace; font-size: 52px; letter-spacing: -.03em; color: #F3EFE6; margin: 18px 0 26px; white-space: nowrap; }
pre.code { font-family: 'Plex', monospace; font-size: 27px; line-height: 1.45; color: #E8E1D3; white-space: pre; }
pre.code mark { background: #2C7C86; color: #fff; padding: 0 8px; }
.facts { border-top: 1px solid #C9B99E; }
.facts div { display: flex; justify-content: space-between; padding: 20px 0; border-bottom: 1px solid #C9B99E; font-size: 30px; }
.facts span:first-child { font-family: 'Plex', monospace; font-size: 21px; letter-spacing: .14em; text-transform: uppercase; color: #55554F; align-self: center; }
.close-center { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 26px; }
.close-center .wave { width: 260px; height: 52px; }
.wordmark-big { font-family: 'Fraunces', serif; font-size: 190px; letter-spacing: -.05em; line-height: 1; }
.tagline { font-family: 'Fraunces', serif; font-style: italic; font-size: 52px; color: #12525E; }
`;

const cards = {
  hook: `<div class="top"><span>Tideline</span><span>Presage challenge · Round Two</span></div>
    <div><p class="eyebrow">A hands-free reading desk</p><h1>Your hands are the <em>bottleneck.</em></h1></div>
    <div class="bottom"><span class="mono">Breath scrolls · Blink opens · Smile goes back</span>${wave}</div>`,
  people: `<div class="top"><span>Tideline</span><span>Who this is for</span></div>
    <div><p class="eyebrow">A reading aid, not a medical device</p><h1>Reading shouldn't require hands.</h1></div>
    <div class="bottom"><span class="mono">Tremor · RSI · spinal cord injury · ALS · muscular dystrophy</span>${wave}</div>`,
  problem: `<div class="top"><span>Tideline</span><span>The alternatives</span></div>
    <div><p class="eyebrow">Today's hands-free options</p>
      <ul class="rows">
        <li><span class="label">Eye tracking</span><span class="desc">precise, expensive, tiring</span></li>
        <li><span class="label">Switch scanning</span><span class="desc">binary, slow</span></li>
        <li><span class="label">Sip and puff</span><span class="desc">it works - with a tube in your mouth</span></li>
      </ul></div>
    <div class="bottom"><span class="kicker">Your breath is already there.</span>${wave}</div>`,
  signal: `<div class="top"><span>Tideline</span><span>One signal</span></div>
    <div><p class="eyebrow">Breathing waveform</p><h1>Every laptop can already see it.</h1>
      <svg class="breath" viewBox="0 0 1640 260" preserveAspectRatio="none"><path d="${breathPath}" fill="none" stroke="#12525E" stroke-width="5" stroke-linecap="round"/></svg>
      <div class="axis"><span>inhale</span><span>exhale</span><span>→ scroll velocity</span></div></div>
    <div class="bottom"><span class="mono">Analog · continuous · quiet</span>${wave}</div>`,
  sdk: `<body class="dark"><div class="top"><span>Tideline</span><span>The live path</span></div>
    <div><p class="eyebrow">SmartSpectra SDK · Node.js</p><h1 class="code-title">@smartspectra/node-sdk</h1>
    <pre class="code">const sdk = new SmartSpectraSDK({
  apiKey: process.env.SMARTSPECTRA_API_KEY,
  requestedMetrics: [
    ...breathingMetrics,
    ...cardioMetrics,
    ...faceMetrics,
  ],
  <mark>enableTelemetry: false,</mark>
});

sdk.on('metrics', (buf) => reader.push(decodeMetrics(buf)));
sdk.useCamera(CameraSelection.default);
sdk.start();</pre></div>
    <div class="bottom"><span class="mono">breathing · blink · expression · presence · pulse</span>${wave}</div></body>`,
  privacy: `<div class="top"><span>Tideline</span><span>Privacy is architecture</span></div>
    <div><p class="eyebrow">What leaves your laptop</p><h1>No video stored.<br/>No account.<br/>No diagnosis.</h1></div>
    <div class="facts">
      <div><span>On-device</span><span>frames are processed in memory and never leave</span></div>
      <div><span>Telemetry</span><span>off in code, not just in a policy</span></div>
      <div><span>Retention</span><span>display settings only</span></div>
    </div>`,
  close: `<div class="top"><span>Tideline</span><span>Read with your breath</span></div>
    <div class="close-center">${wave}<div class="wordmark-big">Tideline</div><div class="tagline">Read with your breath.</div></div>
    <div class="bottom"><span class="mono">github.com/tejas0111/tideline</span><span class="mono">MIT · not a medical device</span></div>`,
};

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
for (const [name, body] of Object.entries(cards)) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head>${body.startsWith('<body') ? body : `<body>${body}</body>`}</html>`;
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('card', name);
}
await browser.close();
