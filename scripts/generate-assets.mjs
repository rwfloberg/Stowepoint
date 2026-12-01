#!/usr/bin/env node
/**
 * Renders brand assets (app icon, splash mark, adaptive icon, favicon) and the
 * demo "sample fridge" photo from HTML using Playwright/Chromium.
 *   node scripts/generate-assets.mjs
 * Re-run after changing the brand colors or mark.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'mobile/assets');
const fontPath = join(root, 'mobile/node_modules/@expo-google-fonts/barlow-condensed/800ExtraBold_Italic/BarlowCondensed_800ExtraBold_Italic.ttf');
// Embedded as a data URL: Chromium blocks file:// fonts on about:blank pages.
const font = `@font-face { font-family: Barlow; src: url(data:font/ttf;base64,${readFileSync(fontPath).toString('base64')}) format('truetype'); }`;

const NAVY = '#0B1F3A';
const DEEP = '#06142A';
const ORANGE = '#FF5A1F';

/** The mark: a heavy italic S with an orange "point" and racing stripes. */
const mark = (size, { background = true, stripes = true } = {}) => `
<div style="width:${size}px;height:${size}px;position:relative;overflow:hidden;
  ${background ? `background:radial-gradient(circle at 30% 20%, #163A66 0%, ${NAVY} 45%, ${DEEP} 100%);` : ''}">
  ${
    stripes
      ? `<div style="position:absolute;left:-10%;bottom:18%;width:130%;height:${size * 0.07}px;background:${ORANGE};transform:rotate(-12deg);"></div>
         <div style="position:absolute;left:-10%;bottom:${18 - 6.5}%;width:130%;height:${size * 0.022}px;background:#fff;opacity:.9;transform:rotate(-12deg);"></div>`
      : ''
  }
  <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;">
    <span style="font-family:Barlow;font-size:${size * 0.78}px;line-height:1;color:#fff;transform:translateX(-${size * 0.03}px) translateY(-${size * 0.02}px);
      text-shadow:0 ${size * 0.012}px ${size * 0.03}px rgba(0,0,0,.35);">S</span>
  </div>
  <div style="position:absolute;width:${size * 0.15}px;height:${size * 0.15}px;border-radius:50%;background:${ORANGE};
    right:${size * 0.2}px;bottom:${size * 0.2}px;box-shadow:0 0 ${size * 0.05}px rgba(255,90,31,.7);"></div>
</div>`;

/** A stylized fridge interior for demoing the scan flow (generic, no real brands). */
const fridge = () => {
  const bottle = (x, h, color, label, w = 70) =>
    `<div style="position:absolute;left:${x}px;bottom:0;width:${w}px;height:${h}px;background:${color};border-radius:18px 18px 8px 8px;
      display:flex;align-items:center;justify-content:center;box-shadow:inset -10px 0 0 rgba(0,0,0,.12)">
      <span style="writing-mode:vertical-rl;transform:rotate(180deg);font:700 20px Arial;color:#fff;letter-spacing:2px">${label}</span></div>`;
  const can = (x, color, label) =>
    `<div style="position:absolute;left:${x}px;bottom:0;width:78px;height:130px;background:linear-gradient(90deg,${color},#fff3 60%,${color});
      border-radius:10px;display:flex;align-items:center;justify-content:center;font:800 15px Arial;color:#fff">${label}</div>`;
  const jar = (x, color, label) =>
    `<div style="position:absolute;left:${x}px;bottom:0;width:120px;height:120px;background:${color};border-radius:14px;
      border-top:22px solid #333;display:flex;align-items:center;justify-content:center;font:800 17px Arial;color:#fff">${label}</div>`;
  const shelf = (top, inner) =>
    `<div style="position:absolute;left:60px;right:60px;top:${top}px;height:330px;">
      ${inner}<div style="position:absolute;left:-20px;right:-20px;bottom:-14px;height:14px;background:rgba(220,235,245,.85);border-radius:4px"></div></div>`;
  return `
<div style="width:1200px;height:1600px;position:relative;background:linear-gradient(#E8F1F7,#CFDDE8);overflow:hidden">
  <div style="position:absolute;inset:30px;border:18px solid #F7FAFC;border-radius:30px;box-shadow:inset 0 0 80px rgba(0,40,80,.18)"></div>
  ${shelf(120, bottle(10, 290, '#C8102E', 'KETCHUP') + bottle(95, 290, '#C8102E', 'KETCHUP') + bottle(200, 230, '#D9A400', 'DIJON', 90) + bottle(320, 260, '#E35B00', 'HOT SAUCE', 60) + jar(420, '#7A5C2E', 'SALSA') + bottle(580, 300, '#E9E4C9', 'WHITE WINE', 80) + jar(700, '#D8C9A3', 'HUMMUS'))}
  ${shelf(520, [0, 90, 180, 270, 360, 450, 540, 630, 720].map((x) => can(x, '#1F4E8C', 'LAGER')).join('') + can(830, '#E0457B', 'SPARKLING') + can(920, '#E0457B', 'SPARKLING'))}
  ${shelf(920, `<div style="position:absolute;left:20px;bottom:0;width:260px;height:120px;background:#F2C14E;border-radius:10px;font:800 22px Arial;color:#6b4a00;display:flex;align-items:center;justify-content:center">CHEDDAR</div>
    <div style="position:absolute;left:320px;bottom:0;width:90px;height:90px;border-radius:50%;background:radial-gradient(#9BD15A,#4E8F1E)"></div>
    <div style="position:absolute;left:420px;bottom:0;width:90px;height:90px;border-radius:50%;background:radial-gradient(#9BD15A,#4E8F1E)"></div>`)}
  ${shelf(1250, `<div style="position:absolute;left:20px;bottom:0;width:980px;height:200px;background:rgba(255,255,255,.55);border-radius:16px;border:3px solid rgba(255,255,255,.9)"></div>`)}
</div>`;
};

const jobs = [
  { file: 'icon.png', size: 1024, html: mark(1024) },
  { file: 'adaptive-icon.png', size: 1024, html: `<div style="padding:200px">${mark(624, { background: false })}</div>`, transparent: true },
  { file: 'splash-icon.png', size: 512, html: mark(512, { background: false, stripes: false }), transparent: true },
  { file: 'favicon.png', size: 48, html: mark(48) },
  { file: 'images/sample-fridge.jpg', width: 1200, height: 1600, html: fridge(), type: 'jpeg' },
];

const browser = await chromium.launch();
for (const job of jobs) {
  const width = job.width ?? job.size;
  const height = job.height ?? job.size;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><head><style>${font} html,body{margin:0;background:${job.transparent ? 'transparent' : '#fff'}}</style></head><body>${job.html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: join(assets, job.file),
    omitBackground: !!job.transparent,
    type: job.type ?? 'png',
    ...(job.type === 'jpeg' ? { quality: 85 } : {}),
    clip: { x: 0, y: 0, width, height },
  });
  await page.close();
  console.log('✓', job.file);
}
await browser.close();
