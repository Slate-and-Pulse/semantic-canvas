#!/usr/bin/env node
/**
 * On-Demand Live Polar.sh License Verification Harness (`npm run test:polar`)
 *
 * Verifies real Polar checkout link availability, live Polar license validation
 * against `api.polar.sh`, Pro feature unlocking, offline reload persistence,
 * and clean license removal in headless Chromium.
 *
 * Usage:
 *   SC_TEST_KEY="SC-XXXX-..." npm run test:polar
 *   SC_TEST_KEY="SC-XXXX-..." npm run test:polar -- --url https://semcanvas.com
 *
 * Note: Never commit real license keys. Mint one test key manually via a $0
 * (100%-off) Polar discount code, then reuse it via SC_TEST_KEY before releases.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const WEB_DIR = path.resolve('dist/web');

const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const safeRel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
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

function redactKey(key) {
  const clean = key.trim();
  if (clean.length <= 8) return 'SC-****';
  return `${clean.slice(0, 5)}****${clean.slice(-4)}`;
}

async function run() {
  const testKey = (process.env.SC_TEST_KEY || process.env.POLAR_TEST_KEY || '').trim();
  const urlIdx = process.argv.indexOf('--url');
  const explicitUrl = urlIdx >= 0 ? process.argv[urlIdx + 1] : null;
  const checkLinkOnly = process.argv.includes('--check-link-only');

  if (!testKey && !checkLinkOnly) {
    console.log('\n=== Semantic Canvas: Live Polar Verification ===');
    console.log('Set SC_TEST_KEY="SC-..." to run full live Polar API + Pro UI verification:');
    console.log('  SC_TEST_KEY="SC-XXXX-..." npm run test:polar');
    console.log('  SC_TEST_KEY="SC-XXXX-..." npm run test:polar -- --url https://semcanvas.com');
    console.log('Or verify the checkout URL only without a key:');
    console.log('  npm run test:polar -- --check-link-only\n');
    process.exit(1);
  }

  let server = null;
  let targetUrl = explicitUrl;
  if (!targetUrl) {
    if (!fs.existsSync(path.join(WEB_DIR, 'app/index.html'))) {
      throw new Error('dist/web/app/index.html not found. Run "npm run build" first or pass --url https://semcanvas.com/app/.');
    }
    const started = await startStaticServer(WEB_DIR);
    server = started.server;
    targetUrl = `${started.url}/app/`;
  } else if (/^https?:\/\/[^/]+\/?$/.test(targetUrl)) {
    targetUrl = `${targetUrl.replace(/\/$/, '')}/app/`;
  }

  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    console.log(`\n=== Semantic Canvas: Live Polar Verification (${targetUrl}) ===`);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on('pageerror', err => errors.push(err.message));

    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('#more-menu-btn', { timeout: 15000 });

    // Load a starter demo if landing on welcome screen so Playbooks & HTML Export are enabled
    if (await page.locator('#empty').isVisible().catch(() => false)) {
      await page.click('#e3');
      await page.waitForSelector('#demo-sheet', { timeout: 5000 });
      await page.click('[data-load-demo="architecture"]');
      await page.waitForSelector('.card', { timeout: 8000 });
    }

    // 1. Verify live Polar checkout link exists and returns HTTP 200
    await page.click('#more-menu-btn');
    await page.click('[data-menu-pro="1"]');
    await page.waitForSelector('#pro-license-dialog[open]', { timeout: 5000 });

    const checkoutHref = await page.locator('.sc-pro-buy').getAttribute('href');
    assert.ok(
      checkoutHref && checkoutHref.startsWith('https://buy.polar.sh/polar_cl_'),
      `Expected live Polar checkout URL, got: ${checkoutHref}`
    );
    const checkoutResp = await page.request.get(checkoutHref, { maxRedirects: 5 });
    assert.equal(
      checkoutResp.status(),
      200,
      `Polar checkout URL returned HTTP ${checkoutResp.status()} (${checkoutHref})`
    );
    console.log(`  PASS  Polar checkout link reachable (HTTP 200): ${checkoutHref}`);

    if (checkLinkOnly) {
      assert.deepEqual(errors, [], `Uncaught page errors: ${errors.join('; ')}`);
      console.log('Live Polar checkout link check passed.\n');
      return;
    }

    // 2. Validate real SC-... key against live api.polar.sh
    let sawLiveValidate200 = false;
    page.on('response', resp => {
      if (
        resp.url() === 'https://api.polar.sh/v1/customer-portal/license-keys/validate' &&
        resp.status() === 200
      ) {
        sawLiveValidate200 = true;
      }
    });

    await page.fill('[data-pro-key-input="1"]', testKey);
    await page.click('[data-pro-activate="1"]');

    await Promise.race([
      page.waitForSelector('#pro-license-dialog:not([open])', { timeout: 15000 }),
      page.waitForSelector('[data-pro-error="1"]', { timeout: 15000 }).then(async () => {
        const msg = await page.locator('[data-pro-error="1"]').innerText();
        throw new Error(`Polar activation failed for ${redactKey(testKey)}: ${msg}`);
      }),
    ]);

    if (testKey.startsWith('SC-')) {
      assert.equal(sawLiveValidate200, true, 'Expected live HTTP 200 from api.polar.sh validate endpoint');
    }
    console.log(`  PASS  Live license key activated (${redactKey(testKey)})`);

    // 3. Verify Pro UI unlocks (Playbooks + White-Label HTML Export)
    await page.click('#more-menu-btn');
    const badge = await page.locator('[data-menu-pro="1"] .sc-pro-pill-active').innerText();
    assert.equal(badge.trim(), 'Active', 'Expected Active badge in Canvas Menu');
    await page.click('[data-menu-playbooks="1"]');
    await page.waitForSelector('#playbooks-dialog[open]', { timeout: 5000 });
    assert.equal(await page.locator('[data-pb-unlock]').count(), 0, 'Expected 0 locked Pro playbooks');
    assert.equal(await page.locator('[data-pb-run]').count(), 4, 'Expected all 4 playbooks runnable');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);

    await page.click('#more-menu-btn');
    await page.click('[data-exp="html"]');
    await page.waitForSelector('#html-export-dialog[open]', { timeout: 5000 });
    assert.equal(
      await page.locator('[data-html-pro-preview="1"]').count(),
      0,
      'Expected watermarked Pro preview toggle to be hidden when Pro is active'
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    console.log('  PASS  Pro Playbooks & White-Label HTML Export unlocked');

    // 4. Verify offline reload persistence (block Polar API and reload)
    let offlinePolarCalls = 0;
    await page.route('https://api.polar.sh/**', route => {
      offlinePolarCalls += 1;
      return route.abort('internetdisconnected');
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#more-menu-btn', { timeout: 15000 });
    await page.click('#more-menu-btn');
    await page.click('[data-menu-pro="1"]');
    await page.waitForSelector('[data-pro-active="1"]', { timeout: 5000 });
    assert.equal(offlinePolarCalls, 0, 'Expected 0 Polar API calls when reloading with cached license');
    console.log('  PASS  Cached Pro license persisted across reload with Polar API offline');

    // 5. Verify Remove License cleanly restores Free gating
    await page.click('[data-pro-remove="1"]');
    await page.waitForSelector('[data-pro-key-input="1"]', { timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    await page.click('#more-menu-btn');
    await page.click('[data-menu-playbooks="1"]');
    await page.waitForSelector('#playbooks-dialog[open]', { timeout: 5000 });
    assert.equal(await page.locator('[data-pb-unlock]').count(), 3, 'Expected 3 Pro playbooks re-locked');
    console.log('  PASS  Remove License restored Free gating cleanly');

    assert.deepEqual(errors, [], `Uncaught page errors: ${errors.join('; ')}`);
    console.log('\nAll Live Polar Verification checks passed!\n');
    await context.close();
  } finally {
    await browser.close();
    if (server) server.close();
  }
}

run().catch(err => {
  console.error(`\nLive Polar Verification FAILED: ${err.message}\n`);
  process.exit(1);
});
