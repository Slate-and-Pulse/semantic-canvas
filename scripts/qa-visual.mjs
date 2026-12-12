#!/usr/bin/env node
/**
 * Layer 4 Visual Snapshot Harness (`npm run qa:visual`)
 *
 * Captures standardized Playwright screenshots across themes and viewports
 * (1360x860 desktop + 390x844 mobile) plus Visual Guide modal and /privacy.html,
 * enforcing zero horizontal page overflow and zero uncaught pageerrors.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const WEB_DIR = path.resolve('dist/web');
const outArgIdx = process.argv.indexOf('--out');
const OUT_DIR = path.resolve(
  outArgIdx >= 0 && process.argv[outArgIdx + 1]
    ? process.argv[outArgIdx + 1]
    : 'dist/qa-visual'
);

const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let safeRel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      let fullPath = path.resolve(rootDir, safeRel);
      if (fullPath.startsWith(rootDir) && fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
        fullPath = path.join(fullPath, 'index.html');
      }
      if (!fullPath.startsWith(rootDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function assertNoOverflow(page, label) {
  const docOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  if (docOverflow > 2) {
    throw new Error(`Horizontal page overflow on "${label}": +${docOverflow}px`);
  }
}

async function run() {
  if (!fs.existsSync(path.join(WEB_DIR, 'index.html'))) {
    throw new Error('dist/web/index.html not found. Run "npm run build" first.');
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, url } = await startStaticServer(WEB_DIR);
  const browser = await chromium.launch({ headless: true });
  const pageErrors = [];
  const captured = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1360, height: 860 } });
    const page = await context.newPage();
    page.on('pageerror', err => pageErrors.push(err.message));

    const snap = async filename => {
      await page.screenshot({ path: path.join(OUT_DIR, filename) });
      captured.push(filename);
    };

    const setTheme = async themeId => {
      await page.evaluate(id => {
        document.documentElement.setAttribute('data-theme', id);
      }, themeId);
      await page.waitForTimeout(80);
    };

    // 0. Static landing page at / (desktop + mobile)
    const landingRes = await page.goto(`${url}/`, { waitUntil: 'networkidle' });
    if (!landingRes || landingRes.status() !== 200) {
      throw new Error(`Expected HTTP 200 for /, got ${landingRes?.status()}`);
    }
    await assertNoOverflow(page, 'landing-desktop-1360x860');
    await snap('00-landing-1360x860.png');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    await assertNoOverflow(page, 'landing-mobile-390x844');
    await snap('00b-landing-mobile-390x844.png');

    // 1. Welcome screen desktop & mobile at /app/
    await page.setViewportSize({ width: 1360, height: 860 });
    await page.goto(`${url}/app/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#empty', { timeout: 10000 });
    await assertNoOverflow(page, 'welcome-desktop-1360x860');
    await snap('01-welcome-1360x860.png');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    await assertNoOverflow(page, 'welcome-mobile-390x844');
    await snap('02-welcome-mobile-390x844.png');

    // 2. Load starter demo across all 5 explicit themes at 1360x860
    await page.setViewportSize({ width: 1360, height: 860 });
    await page.click('#e3');
    await page.waitForSelector('#demo-sheet', { timeout: 5000 });
    await page.click('[data-load-demo="architecture"]');
    await page.waitForSelector('.card', { timeout: 8000 });
    await page.waitForTimeout(150);

    for (const [idx, themeId] of [
      ['03', 'paper-light'],
      ['04', 'midnight-slate'],
      ['05', 'warm-editorial'],
      ['06', 'nord'],
      ['07', 'high-contrast'],
    ]) {
      await setTheme(themeId);
      await assertNoOverflow(page, `canvas-${themeId}-1360x860`);
      await snap(`${idx}-canvas-${themeId}-1360x860.png`);
    }

    // 3. Mobile 390x844 canvas toolbar & board fit
    await setTheme('warm-editorial');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    await assertNoOverflow(page, 'canvas-mobile-390x844');
    await snap('08-canvas-mobile-390x844.png');

    // 4. Static companion pages (privacy, pricing desktop + mobile)
    await page.setViewportSize({ width: 1360, height: 860 });
    const privRes = await page.goto(`${url}/privacy.html`, { waitUntil: 'networkidle' });
    if (!privRes || privRes.status() !== 200) {
      throw new Error(`Expected HTTP 200 for /privacy.html, got ${privRes?.status()}`);
    }
    await assertNoOverflow(page, 'privacy-1360x860');
    await snap('09-privacy-1360x860.png');

    const pricingRes = await page.goto(`${url}/pricing.html`, { waitUntil: 'networkidle' });
    if (!pricingRes || pricingRes.status() !== 200) {
      throw new Error(`Expected HTTP 200 for /pricing.html, got ${pricingRes?.status()}`);
    }
    await assertNoOverflow(page, 'pricing-1360x860');
    await snap('10-pricing-1360x860.png');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(100);
    await assertNoOverflow(page, 'pricing-mobile-390x844');
    await snap('11-pricing-mobile-390x844.png');

    if (pageErrors.length > 0) {
      throw new Error(`Uncaught pageerror(s) during visual capture: ${pageErrors.join(' | ')}`);
    }

    console.log(`\nQA Visual Harness captured ${captured.length} screenshot(s) in ${OUT_DIR}:`);
    for (const file of captured) {
      console.log(`  OK  ${file}`);
    }
    console.log('');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(err => {
  console.error(`\nQA Visual Harness failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
