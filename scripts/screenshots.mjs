#!/usr/bin/env node
/**
 * Walks the exported web build through the main flows on a phone-sized viewport
 * and saves screenshots (light + dark) to docs/screenshots/.
 *   (cd mobile && npm run export:web) && node scripts/screenshots.mjs
 * Also acts as an end-to-end smoke test: it fails if a step can't be reached.
 */
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve-web.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const out = join(dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const PORT = 8099;
const BASE = `http://localhost:${PORT}`;
await mkdir(out, { recursive: true });

const server = await startServer(PORT);
const browser = await chromium.launch();
const errors = [];

async function run(scheme) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`[${scheme}] ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${scheme}] console: ${m.text()}`));
  page.on('dialog', (d) => d.accept());

  const shot = async (name) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${scheme}-${name}.png`) });
    console.log('✓', scheme, name);
  };
  const tap = async (locator) => {
    await locator.first().waitFor({ state: 'visible', timeout: 15000 });
    await locator.first().click();
  };

  await page.goto(BASE);
  await page.getByTestId('onboarding-demo').waitFor({ timeout: 30000 });
  await shot('01-onboarding');

  await tap(page.getByTestId('onboarding-demo'));
  await page.getByTestId('consent-allow').waitFor();
  await shot('02-ai-consent');
  await tap(page.getByTestId('consent-allow'));

  await page.getByText('Sea Ray Sundancer').first().waitFor({ timeout: 20000 });
  await shot('03-home');

  await tap(page.getByText('Sea Ray Sundancer'));
  await page.getByTestId('tile-food').waitFor();
  await shot('04-place');

  await tap(page.getByText('Galley fridge'));
  await page.getByTestId('zone-scan').waitFor();
  await shot('05-zone');

  await tap(page.getByTestId('zone-scan'));
  await page.getByTestId('sample-photo').waitFor();
  await shot('06-capture');

  await tap(page.getByTestId('sample-photo'));
  await page.waitForURL(/processing/, { timeout: 20000 });
  await page.waitForTimeout(400);
  await shot('07-processing');

  await page.getByTestId('review-save').waitFor({ timeout: 20000 });
  await shot('08-review');
  await page.mouse.wheel(0, 900);
  await shot('09-review-not-seen');

  await tap(page.getByTestId('review-save'));
  await page.getByTestId('zone-scan').waitFor({ timeout: 15000 });
  await shot('10-zone-after-scan');

  await page.goto(`${BASE}/search`);
  await page.getByTestId('search-input').waitFor();
  await page.getByTestId('search-input').fill('ketchup');
  await page.getByText('Found', { exact: true }).waitFor();
  await shot('11-search');

  await page.goto(`${BASE}/shop`);
  await page.getByText('Already aboard', { exact: true }).waitFor({ timeout: 15000 });
  await shot('12-shop');

  await page.goto(`${BASE}/settings`);
  await page.getByText('Export CSV', { exact: true }).waitFor();
  await shot('13-settings');

  await page.goto(`${BASE}/paywall`);
  await page.getByText('Founding price', { exact: false }).waitFor();
  await shot('14-paywall');

  await page.goto(`${BASE}/location/new`);
  await page.getByTestId('location-create').waitFor();
  await shot('15-new-place');

  await context.close();
}

try {
  await run('light');
  await run('dark');
} finally {
  await browser.close();
  server.close();
}

const relevant = errors.filter((e) => !/favicon|DevTools|Download the React DevTools/i.test(e));
if (relevant.length) {
  console.log('\nPage errors:\n' + relevant.map((e) => ' - ' + e).join('\n'));
  process.exitCode = 1;
}
