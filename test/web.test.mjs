import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const webDistDir = path.resolve('dist/web');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/' || relPath === '') relPath = '/index.html';
      const filePath = path.resolve(rootDir, `.${relPath}`);
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

async function run() {
  assert.ok(fs.existsSync(path.join(webDistDir, 'index.html')), 'dist/web/index.html exists');
  assert.ok(fs.existsSync(path.join(webDistDir, 'web.js')), 'dist/web/web.js exists');
  assert.ok(fs.existsSync(path.join(webDistDir, 'viewer.js')), 'dist/web/viewer.js exists');
  assert.ok(fs.existsSync(path.join(webDistDir, 'manifest.webmanifest')), 'manifest.webmanifest exists');
  assert.ok(fs.existsSync(path.join(webDistDir, 'sw.js')), 'sw.js exists');
  assert.equal(
    fs.readFileSync(path.join(webDistDir, 'CNAME'), 'utf8').trim(),
    'semcanvas.com',
    'dist/web/CNAME should point to semcanvas.com'
  );

  const { server, baseUrl } = await startStaticServer(webDistDir);
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      viewport: { width: 1360, height: 860 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    const errors = [];
    page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    // 1. First visit opens the Welcome Demo Picker with all 3 starter demos
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('#demo-sheet', { timeout: 10000 });
    const demoCardCount = await page.locator('#demo-sheet [data-demo-card]').count();
    assert.equal(demoCardCount, 3, 'First visit should prompt user to choose from all 3 demos');
    assert.ok(
      (await page.locator('#demo-sheet h3').textContent())?.includes('Choose a Starter Demo'),
      'Welcome demo sheet should greet first-time web visitors'
    );
    assert.ok(
      await page.locator('[data-demo-open-file="1"]').isVisible(),
      'Welcome demo sheet should offer Open .semcanvas file'
    );
    assert.ok(
      await page.locator('[data-demo-start-blank="1"]').isVisible(),
      'Welcome demo sheet should offer Start with a blank canvas'
    );

    // 2. Load the Distributed System Design demo & explore zoom, lenses, and saved views
    await page.click('[data-load-demo="architecture"]');
    await page.waitForSelector('.card', { timeout: 8000 });
    const initialCards = await page.locator('.card').count();
    assert.ok(initialCards >= 6, `Architecture demo should load >= 6 cards (got ${initialCards})`);

    // Optical zoom tier buttons
    await page.click('[data-zoom-tier="detail"]');
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => window.__SC__.getLevel()), 2, 'Detail tier active');

    await page.click('[data-zoom-tier="summary"]');
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => window.__SC__.getLevel()), 1, 'Summary tier active');

    // Flip an in-place Lens on a demo card that has cached lenses
    const nextLensBtn = page.locator('[data-lens-next="1"]').first();
    await nextLensBtn.waitFor({ state: 'visible', timeout: 5000 });
    const beforeLensName = await page.locator('.lens-name').first().textContent();
    await nextLensBtn.click();
    const afterLensName = await page.locator('.lens-name').first().textContent();
    assert.notEqual(afterLensName, beforeLensName, 'Lens carousel should flip to a cached lens');

    // Switch to Saved View ("Tactical <-> Structural")
    const viewTabs = page.locator('#view-tabs [data-view-select]');
    assert.ok((await viewTabs.count()) >= 2, 'Demo should expose Saved Views');
    await viewTabs.nth(1).click();
    await page.waitForTimeout(180);
    assert.equal(
      await viewTabs.nth(1).getAttribute('aria-selected'),
      'true',
      'Second Saved View should become active'
    );
    await viewTabs.nth(0).click();
    await page.waitForTimeout(180);

    // 3. Edit + Persistence across reload + Undo
    await page.click('#add');
    await page.waitForTimeout(550);
    const afterAddCount = await page.evaluate(() => window.__SC__.getDoc().cards.length);
    assert.equal(afterAddCount, initialCards + 1, 'Adding a note should increase card count');

    // Switch theme to Warm Editorial
    await page.click('#more-menu-btn');
    await page.waitForSelector('#canvas-menu');
    await page.click('[data-theme-pick="warm-editorial"]');
    await page.waitForTimeout(100);
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.theme),
      'warm-editorial',
      'Theme should update to warm-editorial'
    );

    // Reload page: IndexedDB should restore board & theme, and welcome DemoSheet should NOT auto-open
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.card', { timeout: 10000 });
    assert.equal(
      await page.locator('#demo-sheet').count(),
      0,
      'Returning visitors should not be re-prompted with welcome DemoSheet'
    );
    assert.equal(
      await page.evaluate(() => window.__SC__.getDoc().cards.length),
      afterAddCount,
      'Board edits should persist in IndexedDB across reload'
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.theme),
      'warm-editorial',
      'Selected theme should persist across reload'
    );

    // 4. Boards Library native <dialog>
    await page.click('#web-boards-btn');
    await page.waitForSelector('#boards-dialog[open]');
    const firstBoardId = await page.locator('#boards-dialog [data-board-row]').first().getAttribute('data-board-row');
    await page.click('#web-new-board-btn');
    await page.waitForTimeout(250);
    assert.equal(
      await page.evaluate(() => window.__SC__.getDoc().cards.length),
      0,
      'New blank board should start with 0 cards'
    );

    // Switch back to the demo board
    await page.click('#web-boards-btn');
    await page.waitForSelector('#boards-dialog[open]');
    await page.click(`#boards-dialog [data-board-row="${firstBoardId}"] .web-board-select`);
    await page.waitForSelector('.card', { timeout: 8000 });
    assert.equal(
      await page.evaluate(() => window.__SC__.getDoc().cards.length),
      afterAddCount,
      'Switching back should restore the demo board'
    );

    // 5. Connect AI Modal (<dialog>) with prominent GitHub Copilot recommendation + Gemini free-tier BYOK + OpenRouter option
    await page.click('#more-menu-btn');
    await page.click('#configure-provider-btn');
    await page.waitForSelector('#connect-ai-dialog[open]');
    assert.ok(
      await page.locator('#web-copilot-callout').isVisible(),
      'Connect AI modal should prominently recommend GitHub Copilot in VS Code'
    );
    assert.equal(
      await page.locator('[data-web-provider="gemini"]').getAttribute('aria-pressed'),
      'true',
      'Google Gemini (Free tier) should be selected first by default in BYOK tabs'
    );
    await page.click('[data-web-provider="openrouter"]');
    assert.ok(
      await page.locator('#openrouter-pkce-btn').isVisible(),
      'OpenRouter tab should quietly offer PKCE sign-in for existing OpenRouter users'
    );
    await page.click('[data-web-provider="gemini"]');
    await page.fill('#web-ai-key', 'AIza-test-local-only-key');
    await page.click('#web-ai-save-btn');
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(() => window.__SC__.getHostConfig().providerId),
      'gemini',
      'Saving Gemini key should activate Gemini provider locally'
    );
    // Switch back to Demo provider cleanly
    await page.click('#more-menu-btn');
    await page.click('#configure-provider-btn');
    await page.waitForSelector('#connect-ai-dialog[open]');
    await page.click('[data-web-provider="demo"]');
    await page.click('#web-ai-save-btn');
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(() => window.__SC__.getHostConfig().isDemo),
      true,
      'Switching back to Demo mode should update host config'
    );

    // 6. Export Interactive Single-File HTML and verify offline read-only viewer!
    await page.click('#more-menu-btn');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-exp="html"]'),
    ]);
    const suggestedName = download.suggestedFilename();
    assert.ok(suggestedName.endsWith('.html'), `Expected .html download, got ${suggestedName}`);

    const tmpHtmlPath = path.join(os.tmpdir(), `semcanvas-e2e-${Date.now()}.html`);
    await download.saveAs(tmpHtmlPath);
    const exportedHtml = fs.readFileSync(tmpHtmlPath, 'utf8');
    fs.unlinkSync(tmpHtmlPath);

    assert.ok(exportedHtml.includes('id="semcanvas-data"'), 'Exported HTML embeds canvas JSON');
    assert.ok(exportedHtml.includes('id="semcanvas-meta"'), 'Exported HTML embeds metadata');
    assert.ok(!exportedHtml.includes('<script src='), 'Exported HTML has zero external script tags');
    assert.ok(!exportedHtml.includes('<link rel="stylesheet"'), 'Exported HTML has zero external stylesheet links');

    // Open exported HTML in a fresh offline page (blocking all network requests!)
    const viewerContext = await browser.newContext({
      viewport: { width: 1360, height: 860 },
      offline: true,
    });
    const viewerPage = await viewerContext.newPage();
    const viewerErrors = [];
    viewerPage.on('pageerror', err => viewerErrors.push(`viewer pageerror: ${err.message}`));
    viewerPage.on('console', msg => {
      if (msg.type() === 'error') {
        viewerErrors.push(`viewer console.error: ${msg.text()}`);
      }
    });

    await viewerPage.setContent(exportedHtml, { waitUntil: 'load' });
    await viewerPage.waitForSelector('.card', { timeout: 10000 });

    assert.equal(
      await viewerPage.evaluate(() => window.__SC__.getHostConfig().hostKind),
      'viewer',
      'Exported HTML should boot in viewer hostKind'
    );
    assert.equal(
      await viewerPage.evaluate(() => document.documentElement.dataset.theme),
      'warm-editorial',
      'Exported HTML should preserve chosen theme'
    );
    assert.ok(
      await viewerPage.locator('#viewer-title-pill').isVisible(),
      'Viewer should display board title & read-only badge'
    );
    assert.ok(
      await viewerPage.locator('#viewer-badge').isVisible(),
      'Viewer should display understated Semantic Canvas attribution badge'
    );
    assert.equal(
      await viewerPage.locator('.mode-switch').count(),
      0,
      'Viewer should hide Edit/Arrange mode switcher'
    );
    assert.equal(
      await viewerPage.locator('#add').count(),
      0,
      'Viewer should hide + Note button'
    );

    // Zoom into Detail tier in viewer: should render read-only prose, zero editable textareas
    await viewerPage.click('[data-zoom-tier="detail"]');
    await viewerPage.waitForTimeout(120);
    assert.equal(await viewerPage.evaluate(() => window.__SC__.getLevel()), 2, 'Viewer zooms to Detail');
    assert.equal(
      await viewerPage.locator('.card textarea').count(),
      0,
      'Viewer should render read-only Markdown prose instead of textareas'
    );
    assert.ok(
      (await viewerPage.locator('.viewer-part-prose').count()) > 0,
      'Viewer Detail tier should render read-only prose blocks'
    );

    // Cached lenses still flip cleanly offline in viewer!
    await viewerPage.click('[data-zoom-tier="summary"]');
    await viewerPage.waitForTimeout(100);
    const vLensNext = viewerPage.locator('[data-lens-next="1"]').first();
    await vLensNext.waitFor({ state: 'visible', timeout: 5000 });
    const vBefore = await viewerPage.locator('.lens-name').first().textContent();
    await vLensNext.click();
    const vAfter = await viewerPage.locator('.lens-name').first().textContent();
    assert.notEqual(vAfter, vBefore, 'Cached lens tabs should flip offline in Interactive HTML viewer');

    // Open Comfortable Reader in viewer (read-only!)
    await viewerPage.locator('[data-a="read"]').first().click();
    await viewerPage.waitForSelector('#reader-sheet');
    assert.equal(
      await viewerPage.locator('#reader-sheet textarea').count(),
      0,
      'Viewer Comfortable Reader should be read-only'
    );
    await viewerPage.click('[data-reader-close="1"]');

    // Saved Views switch cleanly in viewer!
    const viewerTabs = viewerPage.locator('#view-tabs [data-view-select]');
    assert.ok((await viewerTabs.count()) >= 2, 'Viewer exposes all Saved Views');
    assert.equal(await viewerPage.locator('[data-view-add="1"]').count(), 0, 'Viewer hides + View button');
    await viewerTabs.nth(1).click();
    await viewerPage.waitForTimeout(160);
    assert.equal(
      await viewerTabs.nth(1).getAttribute('aria-selected'),
      'true',
      'Viewer switches Saved Views smoothly'
    );

    // Theme switching inside exported HTML works offline!
    await viewerPage.click('#more-menu-btn');
    await viewerPage.waitForSelector('#canvas-menu');
    await viewerPage.click('[data-theme-pick="paper-light"]');
    await viewerPage.waitForTimeout(100);
    assert.equal(
      await viewerPage.evaluate(() => document.documentElement.dataset.theme),
      'paper-light',
      'Viewer theme switcher should work offline'
    );

    // Read-only keyboard guard: pressing 'n' should NOT add a card
    const countBeforeKey = await viewerPage.evaluate(() => window.__SC__.getDoc().cards.length);
    await viewerPage.keyboard.press('Escape');
    await viewerPage.keyboard.press('n');
    await viewerPage.waitForTimeout(120);
    assert.equal(
      await viewerPage.evaluate(() => window.__SC__.getDoc().cards.length),
      countBeforeKey,
      'Pressing N in read-only viewer must not mutate canvas'
    );

    assert.deepEqual(viewerErrors, [], `Unexpected viewer errors: ${viewerErrors.join('; ')}`);
    assert.deepEqual(errors, [], `Unexpected web app errors: ${errors.join('; ')}`);

    await viewerContext.close();
    await context.close();
    console.log('ALL WEB APP + INTERACTIVE HTML EXPORT E2E TESTS PASSED!');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
