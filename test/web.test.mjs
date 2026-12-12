import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const webDistDir = path.resolve('dist/web');
const examplesDir = path.resolve('examples');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.semcanvas': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === '/' || relPath === '') relPath = '/index.html';
      let baseDir = rootDir;
      if (relPath.startsWith('/examples/')) {
        baseDir = examplesDir;
        relPath = relPath.slice('/examples'.length);
      }
      let filePath = path.resolve(baseDir, `.${relPath}`);
      if (filePath.startsWith(baseDir) && fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!filePath.startsWith(baseDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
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

    // 1. Root / serves static landing page and launches cleanly into /app/ welcome screen (#empty)
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-lp-launch="hero"]', { timeout: 10000 });
    const landingH1 = (await page.locator('h1').textContent()) || '';
    assert.ok(landingH1.includes('Zoom from big-picture ideas'), `Unexpected landing H1: ${landingH1}`);
    await page.click('[data-lp-launch="hero"]');
    await page.waitForSelector('#empty', { timeout: 10000 });
    assert.ok(page.url().includes('/app/'), `Expected launch button to route to /app/, got ${page.url()}`);
    assert.equal(
      await page.locator('#demo-sheet').count(),
      0,
      'First visit should land on the standard welcome screen without an auto-popup demo modal'
    );
    const welcomeLead = (await page.locator('#empty .empty-lead').textContent()) || '';
    assert.ok(
      welcomeLead.includes('no account, no cloud database'),
      'Standard web welcome screen should emphasize local-only / zero cloud database operation'
    );
    await page.click('#e3');
    await page.waitForSelector('#demo-sheet', { timeout: 5000 });
    const demoCardCount = await page.locator('#demo-sheet [data-demo-card]').count();
    assert.equal(demoCardCount, 3, 'Demo picker should offer all 3 starter demos');
    assert.ok(
      (await page.locator('#demo-sheet h3').textContent())?.includes('Explore Semantic Canvas'),
      'Demo sheet should show Explore Semantic Canvas heading'
    );
    assert.ok(
      await page.locator('[data-demo-open-file="1"]').isVisible(),
      'Demo sheet should offer Open .semcanvas file'
    );

    // 2. Load the AI Support Assistant demo & explore zoom, lenses, and saved views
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

    // 5. Connect AI Modal (<dialog>) with plain-language copy, GitHub Copilot callout, Gemini free-tier & OpenRouter option
    await page.click('#more-menu-btn');
    assert.ok(
      await page.locator('#menu-feedback-link').isVisible(),
      'Canvas Menu should include subtle Share feedback / Ideas link'
    );
    await page.click('#configure-provider-btn');
    await page.waitForSelector('#connect-ai-dialog[open]');
    const connectText = (await page.locator('#connect-ai-dialog').textContent()) || '';
    assert.ok(
      !connectText.includes('Browser-direct BYOK') && !connectText.includes('zero server proxy'),
      'Connect AI modal should use plain English instead of developer jargon'
    );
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

    // 6. Export Interactive Single-File HTML via HtmlExportModal and verify offline read-only viewer!
    await page.click('#more-menu-btn');
    await page.click('[data-exp="html"]');
    await page.waitForSelector('#html-export-dialog[open]', { timeout: 5000 });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-html-export-go="1"]'),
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

    // 7. v0.2.7 Public URL Viewer (?src=<url>) in fresh browser context + "Open Editable Copy" + "Open from URL…"
    const remoteContext = await browser.newContext({
      viewport: { width: 1360, height: 860 },
    });
    const remotePage = await remoteContext.newPage();
    const remoteErrors = [];
    remotePage.on('pageerror', err => remoteErrors.push(`remote pageerror: ${err.message}`));
    remotePage.on('console', msg => {
      if (msg.type() === 'error') {
        remoteErrors.push(`remote console.error: ${msg.text()}`);
      }
    });

    const showcaseUrl = `${baseUrl}/examples/ai-support-assistant.semcanvas`;
    await remotePage.goto(`${baseUrl}/?src=${encodeURIComponent(showcaseUrl)}`, {
      waitUntil: 'networkidle',
    });
    await remotePage.waitForSelector('.card', { timeout: 10000 });

    assert.equal(
      await remotePage.locator('#demo-sheet').count(),
      0,
      'Public ?src= link should skip the first-visit demo picker'
    );
    assert.ok(
      await remotePage.locator('#viewer-title-pill').isVisible(),
      'Public ?src= link should show read-only board title pill'
    );
    assert.ok(
      await remotePage.locator('#clone-remote-btn').isVisible(),
      'Public ?src= link should display the Open Editable Copy button'
    );
    assert.equal(
      await remotePage.evaluate(() => window.__SC__.getHostConfig().readOnly),
      true,
      'Public ?src= link should open in read-only mode'
    );
    assert.equal(
      await remotePage.locator('#add').count(),
      0,
      'Public ?src= read-only mode should hide + Card button'
    );

    // Click "Open Editable Copy" -> clones to IndexedDB, clears ?src=, unlocks editing!
    await remotePage.click('#clone-remote-btn');
    await remotePage.waitForSelector('#add', { timeout: 8000 });
    assert.equal(
      await remotePage.evaluate(() => window.__SC__.getHostConfig().readOnly),
      false,
      'Open Editable Copy should switch cleanly into editable mode'
    );
    assert.equal(
      await remotePage.evaluate(() => new URLSearchParams(window.location.search).has('src')),
      false,
      'Open Editable Copy should strip ?src= from address bar'
    );
    assert.ok(
      await remotePage.locator('#web-boards-btn').isVisible(),
      'Editable copy should restore the Boards switcher button'
    );

    // About modal should expose Feedback link and zero jargon
    await remotePage.click('#brand-btn');
    await remotePage.waitForSelector('#about-sheet');
    assert.ok(
      await remotePage.locator('#about-feedback-link').isVisible(),
      'About modal should display Share feedback / Ideas link'
    );
    const aboutText = (await remotePage.locator('#about-sheet').textContent()) || '';
    assert.ok(!aboutText.includes('Offline Mock') && !aboutText.includes('XML data tags'));
    await remotePage.click('[data-about-ok="1"]');

    // Open from URL… inside Boards modal loads remote board and syncs ?src= to URL bar
    await remotePage.click('#web-boards-btn');
    await remotePage.waitForSelector('#boards-dialog[open]');
    const boardsText = (await remotePage.locator('#boards-dialog').textContent()) || '';
    assert.ok(!boardsText.includes('IndexedDB'), 'Boards modal should avoid IndexedDB jargon');
    await remotePage.click('#web-open-url-toggle-btn');
    await remotePage.fill('#web-remote-url-input', showcaseUrl);
    await remotePage.click('#web-open-url-submit');
    await remotePage.waitForSelector('#clone-remote-btn', { timeout: 8000 });
    assert.equal(
      await remotePage.evaluate(() => new URLSearchParams(window.location.search).get('src')),
      showcaseUrl,
      'Opening via Boards -> Open from URL should sync ?src= into address bar'
    );

    // Graceful recovery when ?src= points to a missing 404 board
    const badPage = await remoteContext.newPage();
    await badPage.goto(`${baseUrl}/?src=${encodeURIComponent(`${baseUrl}/examples/missing.semcanvas`)}`, {
      waitUntil: 'networkidle',
    });
    await badPage.waitForSelector('#web-boards-btn', { timeout: 10000 });
    assert.equal(
      await badPage.evaluate(() => window.__SC__.getHostConfig().readOnly),
      false,
      'Broken ?src= URL should fall back cleanly to editable workspace'
    );
    assert.equal(
      await badPage.evaluate(() => new URLSearchParams(window.location.search).has('src')),
      false,
      'Broken ?src= URL should be cleaned from address bar on fallback'
    );

    assert.deepEqual(remoteErrors, [], `Unexpected remote viewer errors: ${remoteErrors.join('; ')}`);

    // 8. v0.2.7 Mobile Viewport (390x844) ergonomics: topbar fit, sticky menu, smooth 2-finger pinch-zoom, and mobile-fitted new card editor
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const mobilePage = await mobileContext.newPage();
    const mobileErrors = [];
    mobilePage.on('pageerror', err => mobileErrors.push(`mobile pageerror: ${err.message}`));
    mobilePage.on('console', msg => {
      if (msg.type() === 'error') {
        mobileErrors.push(`mobile console.error: ${msg.text()}`);
      }
    });

    await mobilePage.goto(`${baseUrl}/app/`, { waitUntil: 'networkidle' });
    await mobilePage.waitForSelector('#empty', { timeout: 10000 });
    assert.equal(
      await mobilePage.locator('#demo-sheet').count(),
      0,
      'Mobile first visit should land cleanly on standard welcome screen'
    );
    const mobileWelcomeText = (await mobilePage.locator('#empty').textContent()) || '';
    assert.ok(
      mobileWelcomeText.includes('no account, no cloud database'),
      'Mobile welcome screen should clearly state zero-database local-only operation'
    );
    await mobilePage.click('#e3');
    await mobilePage.waitForSelector('#demo-sheet', { timeout: 5000 });
    const demoBox = await mobilePage.locator('#demo-sheet').boundingBox();
    assert.ok(demoBox && demoBox.width <= 390, `Demo sheet should fit mobile width (got ${demoBox?.width})`);

    await mobilePage.click('[data-load-demo="tasks"]');
    await mobilePage.waitForSelector('.gn, .card:not(.gh)', { timeout: 10000 });

    const menuBtnBox = await mobilePage.locator('#more-menu-btn').boundingBox();
    assert.ok(
      menuBtnBox && menuBtnBox.x >= 0 && menuBtnBox.x + menuBtnBox.width <= 391,
      `Canvas menu button (⋯) must remain pinned inside 390px mobile viewport (got x=${menuBtnBox?.x}, w=${menuBtnBox?.width})`
    );
    const zoomPillBox = await mobilePage.locator('#zb').boundingBox();
    assert.ok(
      zoomPillBox && zoomPillBox.x >= 0 && zoomPillBox.x + zoomPillBox.width <= 391,
      `Zoom pill must fit inside 390px mobile viewport (got x=${zoomPillBox?.x}, w=${zoomPillBox?.width})`
    );
    assert.equal(
      await mobilePage.locator('#shift-hint').isVisible(),
      false,
      'Desktop Shift modifier hint should be hidden on mobile viewports'
    );

    // Smooth 2-finger pinch-zoom check (must scale proportionally 1.4x without exponential compounding!)
    await mobilePage.click('[data-zoom-tier="summary"]');
    await mobilePage.waitForTimeout(150);
    const pinchResult = await mobilePage.evaluate(() => {
      const view = document.getElementById('view');
      const startScale = window.__SC__.getView().S;
      const fire = (type, pointerId, clientX, clientY) => {
        view.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId,
            pointerType: 'touch',
            clientX,
            clientY,
          })
        );
      };
      // Start 2 fingers 100px apart centered at (195, 420)
      fire('pointerdown', 101, 145, 420);
      fire('pointerdown', 102, 245, 420);
      // Spread smoothly across 8 frames to 140px apart (exact 1.4x ratio)
      for (let i = 1; i <= 8; i += 1) {
        const half = 50 + (20 * i) / 8;
        fire('pointermove', 101, 195 - half, 420);
        fire('pointermove', 102, 195 + half, 420);
      }
      fire('pointerup', 101, 125, 420);
      fire('pointerup', 102, 265, 420);
      return { startScale };
    });
    await mobilePage.waitForTimeout(180);
    const endScale = await mobilePage.evaluate(() => window.__SC__.getView().S);
    const expectedScale = Math.min(4, Math.max(0.15, pinchResult.startScale * 1.4));
    assert.ok(
      Math.abs(endScale - expectedScale) < 0.06,
      `Pinch-zoom should scale smoothly to ~${expectedScale.toFixed(3)} without compounding jump (got ${endScale.toFixed(3)})`
    );

    // Clicking + Card on mobile opens the responsive Reader editor fitting cleanly inside 390px!
    await mobilePage.locator('#add').scrollIntoViewIfNeeded();
    await mobilePage.click('#add');
    await mobilePage.waitForSelector('#reader-sheet', { timeout: 5000 });
    const readerBox = await mobilePage.locator('#reader-sheet').boundingBox();
    assert.ok(
      readerBox && readerBox.x >= 0 && readerBox.x + readerBox.width <= 391,
      `New card editor modal must fit cleanly inside 390px mobile viewport (got x=${readerBox?.x}, w=${readerBox?.width})`
    );
    await mobilePage.fill('#reader-sheet textarea[data-reader-part="0"]', 'Mobile note captured smoothly.');
    await mobilePage.click('[data-reader-close="1"]');

    // v0.2.8: Mobile AboutModal must fit strictly within 390x844 viewport with Beta badge & feedback link
    await mobilePage.click('#brand-btn');
    await mobilePage.waitForSelector('#about-sheet', { timeout: 5000 });
    const mobileAbout = await mobilePage.evaluate(() => {
      const el = document.getElementById('about-sheet');
      const r = el.getBoundingClientRect();
      return {
        x: r.x,
        right: r.right,
        y: r.y,
        bottom: r.bottom,
        overflowX: el.scrollWidth > el.clientWidth + 2,
        hasBeta: Boolean(el.querySelector('[data-beta-badge="1"]')),
        hasFeedback: Boolean(el.querySelector('#about-feedback-link')),
      };
    });
    assert.ok(
      mobileAbout.x >= 0 &&
        mobileAbout.right <= 391 &&
        mobileAbout.bottom <= 845 &&
        !mobileAbout.overflowX &&
        mobileAbout.hasBeta &&
        mobileAbout.hasFeedback,
      `Mobile AboutModal must fit 390x844 without horizontal overflow (got ${JSON.stringify(mobileAbout)})`
    );
    await mobilePage.click('[data-about-ok="1"]');

    // v0.2.8: Mobile ArrangeBar & ViewTabsBar must fit cleanly with zero overlapping sections
    const mobileViewTabs = await mobilePage.evaluate(() => {
      const bar = document.getElementById('view-tabs');
      if (!bar) return null;
      const list = bar.querySelector('.view-tabs-list')?.getBoundingClientRect();
      const overlay = bar.querySelector('.view-overlay-toggle')?.getBoundingClientRect();
      return {
        barRight: bar.getBoundingClientRect().right,
        listRight: list?.right || 0,
        overlayLeft: overlay?.left || 999,
      };
    });
    if (mobileViewTabs) {
      assert.ok(
        mobileViewTabs.barRight <= 391 && mobileViewTabs.listRight <= mobileViewTabs.overlayLeft + 2,
        `Mobile ViewTabsBar must not overlap or clip (got ${JSON.stringify(mobileViewTabs)})`
      );
    }

    await mobilePage.click('.mode-switch button[data-mode="arrange"]');
    await mobilePage.waitForSelector('#arrange-bar', { timeout: 5000 });
    const mobileArrange = await mobilePage.evaluate(() => {
      const bar = document.getElementById('arrange-bar').getBoundingClientRect();
      const presets = document.querySelector('.arrange-presets').getBoundingClientRect();
      const actions = document.querySelector('.arrange-actions').getBoundingClientRect();
      const actionBtns = [...document.querySelectorAll('.arrange-actions button')].map(b =>
        b.getBoundingClientRect()
      );
      let btnOverlap = false;
      for (let i = 0; i < actionBtns.length; i += 1) {
        for (let j = i + 1; j < actionBtns.length; j += 1) {
          const a = actionBtns[i];
          const b = actionBtns[j];
          if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) {
            btnOverlap = true;
          }
        }
      }
      return {
        barLeft: bar.left,
        barRight: bar.right,
        presetsBottom: presets.bottom,
        actionsTop: actions.top,
        btnOverlap,
      };
    });
    assert.ok(
      mobileArrange.barLeft >= 0 &&
        mobileArrange.barRight <= 391 &&
        mobileArrange.presetsBottom <= mobileArrange.actionsTop + 1 &&
        !mobileArrange.btnOverlap,
      `Mobile ArrangeBar sections must not overlap or overflow 390px (got ${JSON.stringify(mobileArrange)})`
    );
    await mobilePage.click('#arrange-bar button[data-arr="cancel"]');
    await mobilePage.waitForTimeout(100);

    // v0.2.8: Multi-zoom overlap sweep on Demo 2 (groups + ungrouped Bridge + Stress-Test tray)
    await mobilePage.click('#web-boards-btn');
    await mobilePage.waitForSelector('#web-demos-btn', { timeout: 5000 });
    await mobilePage.click('#web-demos-btn');
    await mobilePage.waitForSelector('[data-load-demo="architecture"]', { timeout: 5000 });
    await mobilePage.click('[data-load-demo="architecture"]');
    await mobilePage.waitForTimeout(300);
    for (const zoomS of [0.25, 0.42, 0.56, 0.68, 1.0, 1.65]) {
      await mobilePage.evaluate(s => {
        window.__SC__.setView({ S: s, PX: 120, PY: 140 });
      }, zoomS);
      await mobilePage.waitForTimeout(160);
      const overlapReport = await mobilePage.evaluate(() => {
        const rects = [];
        for (const el of document.querySelectorAll('.gn')) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) rects.push({ kind: 'gn', id: el.textContent?.slice(0, 20), r });
        }
        for (const el of document.querySelectorAll('.card:not(.gh)')) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) rects.push({ kind: 'card', id: el.getAttribute('data-id'), r });
        }
        const pairs = [];
        for (let i = 0; i < rects.length; i += 1) {
          for (let j = i + 1; j < rects.length; j += 1) {
            const a = rects[i].r;
            const b = rects[j].r;
            const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (ox > 4 && oy > 4) {
              pairs.push(`${rects[i].kind}:${rects[i].id} x ${rects[j].kind}:${rects[j].id} (${Math.round(ox)}x${Math.round(oy)})`);
            }
          }
        }
        return pairs;
      });
      assert.deepEqual(
        overlapReport,
        [],
        `Zero card/group overlaps expected at zoom ${zoomS}x (got: ${overlapReport.join(', ')})`
      );
    }

    // v0.2.8 Desktop checks: 2D Grid whisper-quiet links + Markdown click-to-edit & Reader Write/Preview/Split
    await page.click('#web-boards-btn');
    await page.waitForSelector('#web-demos-btn', { timeout: 5000 });
    await page.click('#web-demos-btn');
    await page.waitForSelector('[data-load-demo="tasks"]', { timeout: 5000 });
    await page.click('[data-load-demo="tasks"]');
    await page.waitForTimeout(300);
    // Switch to Effort x Impact 2D Quadrant view
    await page.click('#view-tabs .view-tab:nth-child(2) .view-tab-btn');
    await page.waitForTimeout(220);
    // Clear selection by clicking empty background
    await page.mouse.click(20, 400);
    await page.waitForTimeout(120);
    const gridCalm = await page.evaluate(() => ({
      edgeCurvesAtRest: document.querySelectorAll('#lk path.edge-curve').length,
      sibTrays: document.querySelectorAll('#lk rect.sib-tray').length,
      groupChips: document.querySelectorAll('.card .chip-action').length,
    }));
    assert.equal(gridCalm.edgeCurvesAtRest, 0, '2D Quadrant should hide concept-map links at rest');
    assert.equal(gridCalm.sibTrays, 0, '2D Quadrant should hide unfolded sibling trays');
    assert.equal(gridCalm.groupChips, 0, '2D Quadrant should hide redundant card group chips');

    // Hovering/selecting a linked card reveals its connected edges on 2D Quadrant
    const firstCardId = await page.evaluate(() => window.__SC__.getDoc().edges[0]?.from);
    if (firstCardId) {
      await page.hover(`.card[data-id="${firstCardId}"]`);
      await page.waitForTimeout(120);
      const activeCurves = await page.evaluate(() => document.querySelectorAll('#lk path.edge-curve').length);
      assert.ok(activeCurves >= 1, 'Hovering a linked card on 2D Quadrant should illuminate its connected edges');
    }

    // Zoom into Detail tier: cards show rendered Markdown checklists (not raw textareas) and toggle checkboxes live
    await page.evaluate(() => {
      const c = window.__SC__.getDoc().cards[0];
      window.__SC__.setView({ S: 1.65, PX: 400 - c.x * 1.65, PY: 220 - c.y * 1.65 });
    });
    await page.waitForTimeout(180);
    const detailCheck = await page.evaluate(() => ({
      previews: document.querySelectorAll('.card-md-preview').length,
      checkboxes: document.querySelectorAll('.card-md-preview .md-task-cb').length,
      rawTextareas: document.querySelectorAll('.card textarea').length,
    }));
    assert.ok(detailCheck.previews >= 1 && detailCheck.checkboxes >= 1, 'Detail cards should render Markdown checklists');
    assert.equal(detailCheck.rawTextareas, 0, 'Non-empty Detail cards should show clean Markdown preview at rest');

    // Clicking Reader opens upgraded Note Editor with Preview / Write / Split tabs & formatting toolbar
    const targetCardId = await page.evaluate(() => window.__SC__.getDoc().cards[0].id);
    await page.click(`.card[data-id="${targetCardId}"] [data-a="read"]`);
    await page.waitForSelector('#reader-sheet', { timeout: 5000 });
    assert.ok(
      (await page.locator('[data-reader-mode="write"]').count()) === 1 &&
        (await page.locator('[data-reader-mode="preview"]').count()) === 1 &&
        (await page.locator('[data-reader-mode="split"]').count()) === 1,
      'Note Editor modal should expose Write, Preview, and Split mode tabs'
    );
    await page.click('[data-reader-mode="write"]');
    await page.waitForSelector('.reader-fmt-bar [data-md-fmt="bold"]', { timeout: 3000 });
    await page.click('[data-reader-mode="split"]');
    await page.waitForSelector('.reader-body-split .reader-split-preview', { timeout: 3000 });
    await page.click('[data-reader-close="1"]');

    // v0.2.8: Web Import Source picker (#imb -> From URL / Paste text / Choose file)
    await page.click('#imb');
    await page.waitForSelector('#import-source-sheet', { timeout: 5000 });
    // v0.2.9: Pressing Escape closes ImportSourceModal cleanly
    await page.keyboard.press('Escape');
    await page.waitForSelector('#import-source-sheet', { state: 'detached', timeout: 3000 });
    await page.click('#imb');
    await page.waitForSelector('#import-source-sheet', { timeout: 5000 });
    await page.click('[data-import-tab="paste"]');
    await page.fill('#import-paste-ta', '- [ ] First imported item\n- [ ] Second imported item');
    await page.fill('#import-paste-source', 'https://example.com/checklist');
    await page.click('[data-import-paste-go="1"]');
    await page.waitForSelector('#import-sheet', { timeout: 5000 });
    await page.click('#import-sheet .btn-ghost');

    // v0.2.9: Web AI status pill opens Connect AI modal & ExportSheet uses Web copy without raw backticks
    await page.click('#ai-status-pill');
    await page.waitForSelector('#connect-ai-dialog[open]', { timeout: 5000 });
    await page.click('#connect-ai-dialog .web-modal-close');
    await page.waitForTimeout(60);

    await page.click('#synth-btn');
    await page.waitForSelector('#export-sheet', { timeout: 5000 });
    const webExportText = await page.locator('#export-sheet').innerText();
    assert.ok(
      webExportText.includes('Preview Markdown') && !webExportText.includes('`.md`'),
      `Web ExportSheet should show Preview Markdown with zero literal backticks (got ${webExportText})`
    );
    await page.keyboard.press('Escape');

    // v0.2.9: Mobile Visual Guide modal fits strictly within 390x844 with all 7 schematic SVGs
    await mobilePage.click('#help-btn');
    await mobilePage.waitForSelector('[data-help-visual-guide="1"]', { timeout: 5000 });
    await mobilePage.click('[data-help-visual-guide="1"]');
    await mobilePage.waitForSelector('#visual-guide-dialog[open]', { timeout: 5000 });
    const mobileVg = await mobilePage.evaluate(() => {
      const dlg = document.getElementById('visual-guide-dialog');
      const r = dlg.getBoundingClientRect();
      return {
        x: r.x,
        right: r.right,
        bottom: r.bottom,
        overflowX: dlg.scrollWidth > dlg.clientWidth + 2,
        sections: dlg.querySelectorAll('[data-vg-section]').length,
      };
    });
    assert.ok(
      mobileVg.x >= 0 &&
        mobileVg.right <= 391 &&
        mobileVg.bottom <= 845 &&
        !mobileVg.overflowX &&
        mobileVg.sections === 7,
      `Mobile Visual Guide must fit 390x844 cleanly with 7 sections (got ${JSON.stringify(mobileVg)})`
    );
    await mobilePage.click('[data-vg-ok="1"]');

    // v0.2.10: Enterprise trust & agent discoverability assets + clean static fallback removal
    assert.equal(
      await page.locator('.sc-static-fallback').count(),
      0,
      'Pre-rendered static HTML fallback should be cleanly removed on Preact mount'
    );
    const trustChecks = [
      ['/', 'Instant, Free Local Install Directly From Your Browser'],
      ['/app/', 'Semantic Canvas Workspace'],
      ['/pricing.html', 'Get Semantic Canvas Pro ($39 One-Time)'],
      ['/privacy.html', 'Privacy Policy'],
      ['/robots.txt', 'Sitemap: https://semcanvas.com/sitemap.xml'],
      ['/sitemap.xml', 'https://semcanvas.com/app/'],
      ['/.well-known/security.txt', 'https://semcanvas.com/.well-known/security.txt'],
      ['/llms.txt', 'semcanvas_create'],
      ['/schema-v2.json', '"schemaVersion"'],
    ];
    for (const [assetPath, expectedText] of trustChecks) {
      const resp = await page.request.get(`${baseUrl}${assetPath}`);
      assert.equal(resp.status(), 200, `Expected HTTP 200 for ${assetPath}`);
      const body = await resp.text();
      assert.ok(body.includes(expectedText), `Expected "${expectedText}" in ${assetPath}`);
    }

    // v0.3.0: Pro License modal, Custom Personas, Playbooks, Presentation Mode & Encrypted HTML Preview
    await page.click('#more-menu-btn');
    await page.click('[data-menu-pro="1"]');
    await page.waitForSelector('#pro-license-dialog[open]', { timeout: 5000 });
    await page.fill('[data-pro-key-input="1"]', 'INVALID-KEY');
    await page.click('[data-pro-activate="1"]');
    await page.waitForSelector('[data-pro-error="1"]', { timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);

    // Create 1 free Personal Persona and confirm it appears in LensPicker
    await page.click('#more-menu-btn');
    await page.click('[data-menu-personas="1"]');
    await page.waitForSelector('#personas-dialog[open]', { timeout: 5000 });
    await page.fill('[data-persona-name="1"]', 'VP of Finance');
    await page.fill('[data-persona-desc="1"]', 'Focuses on unit economics and payback period.');
    await page.click('[data-persona-add="1"]');
    await page.waitForSelector('[data-persona-item]', { timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);

    // Open Presentation Mode (auto-builds stops) and step forward/exit
    await page.click('#more-menu-btn');
    await page.click('[data-menu-present="1"]');
    await page.waitForSelector('#presentation-bar', { timeout: 5000 });
    const countBefore = await page.locator('[data-present-count="1"]').innerText();
    assert.ok(countBefore.includes('Stop 1 /'), `Expected Stop 1 / N, got ${countBefore}`);
    await page.click('[data-present-next="1"]');
    await page.waitForTimeout(120);
    const countAfter = await page.locator('[data-present-count="1"]').innerText();
    assert.ok(countAfter.includes('Stop 2 /'), `Expected Stop 2 / N, got ${countAfter}`);
    await page.click('[data-present-exit="1"]');
    await page.waitForTimeout(80);

    // Export Watermarked Pro Preview + AES-GCM Password-Protected Interactive HTML and decrypt offline!
    await page.click('#more-menu-btn');
    await page.click('[data-exp="html"]');
    await page.waitForSelector('#html-export-dialog[open]', { timeout: 5000 });
    await page.click('[data-html-pro-preview="1"] input');
    await page.fill('[data-html-password="1"]', 'testpass123');
    const [encDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-html-export-go="1"]'),
    ]);
    const encHtmlPath = path.join(os.tmpdir(), `semcanvas-enc-e2e-${Date.now()}.html`);
    await encDownload.saveAs(encHtmlPath);
    const encHtmlRaw = fs.readFileSync(encHtmlPath, 'utf8');
    assert.ok(encHtmlRaw.includes('id="semcanvas-encrypted"'), 'Exported HTML should contain encrypted envelope');

    const encContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const encPage = await encContext.newPage();
    await encPage.route('**/*', route => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith('file://') || reqUrl.startsWith('data:')) return route.continue();
      return route.abort();
    });
    await encPage.goto(`file://${encHtmlPath}`, { waitUntil: 'load' });
    await encPage.waitForSelector('[data-encrypted-gate="1"]', { timeout: 5000 });
    await encPage.fill('[data-unlock-password="1"]', 'wrong-pass');
    await encPage.click('[data-unlock-submit="1"]');
    await encPage.waitForSelector('[data-unlock-error="1"]', { timeout: 5000 });
    await encPage.fill('[data-unlock-password="1"]', 'testpass123');
    await encPage.click('[data-unlock-submit="1"]');
    await encPage.waitForSelector('#viewer-title-pill', { timeout: 8000 });
    assert.ok((await encPage.locator('.card').count()) >= 1, 'Decrypted HTML should render canvas cards');
    assert.equal(await encPage.locator('[data-pro-preview-banner="1"]').count(), 1, 'Watermarked Pro Preview banner should render');
    assert.equal(await encPage.locator('[data-viewer-present="1"]').count(), 1, 'Exported HTML should show Play Walkthrough button');
    await encContext.close();
    fs.unlinkSync(encHtmlPath);

    // 13. Browser PWA Install Recommendation: top-bar Install pill, guide dialog, beforeinstallprompt & mobile strip
    await page.waitForSelector('#install-app-btn', { timeout: 5000 });
    await page.click('#install-app-btn');
    await page.waitForSelector('#install-app-dialog[open]', { timeout: 5000 });
    const installTitle = await page.locator('#sc-install-title').innerText();
    assert.ok(installTitle.includes('Install Semantic Canvas'), `Expected install dialog title, got ${installTitle}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    assert.equal(await page.locator('#install-app-dialog[open]').count(), 0, 'Install dialog should close on Escape');

    // Synthetic beforeinstallprompt should invoke native prompt() and auto-hide button when accepted
    const promptCalled = await page.evaluate(async () => {
      let called = false;
      const evt = new Event('beforeinstallprompt', { cancelable: true });
      Object.defineProperty(evt, 'prompt', {
        value: async () => {
          called = true;
        },
      });
      Object.defineProperty(evt, 'userChoice', {
        value: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
      });
      window.dispatchEvent(evt);
      document.getElementById('install-app-btn')?.click();
      await new Promise(r => setTimeout(r, 80));
      return called;
    });
    assert.equal(promptCalled, true, 'Clicking #install-app-btn should invoke captured beforeinstallprompt.prompt()');
    assert.equal(
      await page.locator('#install-app-btn').count(),
      0,
      'Install button should auto-hide once PWA installation is accepted'
    );

    // Mobile slim install strip renders cleanly with zero overflow and persists dismissal
    await mobilePage.waitForSelector('[data-install-strip="1"]', { timeout: 5000 });
    const mobileStripOverflow = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(mobileStripOverflow <= 2, `Mobile install strip caused horizontal overflow: +${mobileStripOverflow}px`);
    await mobilePage.click('[data-install-strip-dismiss="1"]');
    await mobilePage.waitForTimeout(60);
    assert.equal(await mobilePage.locator('[data-install-strip="1"]').count(), 0, 'Mobile install strip should dismiss on click');
    await mobilePage.reload({ waitUntil: 'networkidle' });
    await mobilePage.waitForTimeout(150);
    assert.equal(
      await mobilePage.locator('[data-install-strip="1"]').count(),
      0,
      'Dismissed mobile install strip should stay hidden after reload'
    );

    // 14. Mocked Polar License E2E: checkout link, revoked/expired/granted keys, Pro unlock, offline reload & removal
    const polarContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const polarPage = await polarContext.newPage();
    const polarErrors = [];
    polarPage.on('pageerror', err => polarErrors.push(err.message));

    const polarRequests = [];
    await polarPage.route('https://api.polar.sh/v1/customer-portal/license-keys/validate', async route => {
      const body = route.request().postDataJSON() || {};
      polarRequests.push(body);
      if (body.key === 'SC-REVOKED-0001') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'revoked', display_key: 'SC-REVOKED-0001' }),
        });
      }
      if (body.key === 'SC-EXPIRED-0001') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'granted',
            display_key: 'SC-EXPIRED-0001',
            expires_at: '2020-01-01T00:00:00Z',
          }),
        });
      }
      if (body.key === 'SC-MOCK-PRO-1234') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'granted',
            display_key: 'SC-****-1234',
            limit_activations: 5,
            created_at: '2026-12-12T09:00:00Z',
            customer: { email: 'buyer@example.com', name: 'Test Buyer' },
          }),
        });
      }
      return route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'License key not found.' }),
      });
    });

    await polarPage.goto(`${baseUrl}/app/`, { waitUntil: 'networkidle' });
    await polarPage.waitForSelector('#empty', { timeout: 10000 });
    await polarPage.click('#e3');
    await polarPage.waitForSelector('#demo-sheet', { timeout: 5000 });
    await polarPage.click('[data-load-demo="architecture"]');
    await polarPage.waitForSelector('.card', { timeout: 8000 });

    await polarPage.click('#more-menu-btn');
    await polarPage.click('[data-menu-pro="1"]');
    await polarPage.waitForSelector('#pro-license-dialog[open]', { timeout: 5000 });
    const checkoutHref = await polarPage.locator('.sc-pro-buy').getAttribute('href');
    assert.ok(
      checkoutHref && checkoutHref.startsWith('https://buy.polar.sh/polar_cl_'),
      `Expected live Polar checkout URL, got ${checkoutHref}`
    );

    // Revoked key rejected cleanly
    await polarPage.fill('[data-pro-key-input="1"]', 'SC-REVOKED-0001');
    await polarPage.click('[data-pro-activate="1"]');
    await polarPage.waitForSelector('[data-pro-error="1"]', { timeout: 5000 });
    const revokedMsg = await polarPage.locator('[data-pro-error="1"]').innerText();
    assert.ok(revokedMsg.toLowerCase().includes('revoked'), `Expected revoked message, got ${revokedMsg}`);

    // Expired key rejected cleanly
    await polarPage.fill('[data-pro-key-input="1"]', 'SC-EXPIRED-0001');
    await polarPage.click('[data-pro-activate="1"]');
    await polarPage.waitForTimeout(80);
    const expiredMsg = await polarPage.locator('[data-pro-error="1"]').innerText();
    assert.ok(expiredMsg.toLowerCase().includes('expired'), `Expected expired message, got ${expiredMsg}`);

    // Valid granted key activates Pro & sends configured Polar org ID
    await polarPage.fill('[data-pro-key-input="1"]', 'SC-MOCK-PRO-1234');
    await polarPage.click('[data-pro-activate="1"]');
    await polarPage.waitForTimeout(150);
    assert.equal(await polarPage.locator('#pro-license-dialog[open]').count(), 0, 'Pro dialog should close after activation');
    const lastReq = polarRequests[polarRequests.length - 1];
    assert.equal(lastReq.organization_id, '9c59b4d6-f22f-4a84-ab7b-11d1d6a61d16');

    // Confirm Pro Playbooks and White-Label HTML Export unlock
    await polarPage.click('#more-menu-btn');
    const proMenuBadge = await polarPage.locator('[data-menu-pro="1"] .sc-pro-pill-active').innerText();
    assert.equal(proMenuBadge.trim(), 'Active');
    await polarPage.click('[data-menu-playbooks="1"]');
    await polarPage.waitForSelector('#playbooks-dialog[open]', { timeout: 5000 });
    assert.equal(await polarPage.locator('[data-pb-unlock]').count(), 0, 'All Pro playbooks should be unlocked');
    assert.equal(await polarPage.locator('[data-pb-run]').count(), 4, 'All 4 playbooks should be runnable');
    await polarPage.keyboard.press('Escape');
    await polarPage.waitForTimeout(60);

    await polarPage.click('#more-menu-btn');
    await polarPage.click('[data-exp="html"]');
    await polarPage.waitForSelector('#html-export-dialog[open]', { timeout: 5000 });
    assert.equal(
      await polarPage.locator('[data-html-pro-preview="1"]').count(),
      0,
      'Watermarked Pro Preview toggle should disappear for active Pro license'
    );
    await polarPage.keyboard.press('Escape');
    await polarPage.waitForTimeout(60);

    // Offline reload persistence: abort all Polar API calls and reload
    await polarPage.unroute('https://api.polar.sh/v1/customer-portal/license-keys/validate');
    let offlinePolarAttempts = 0;
    await polarPage.route('https://api.polar.sh/**', route => {
      offlinePolarAttempts += 1;
      return route.abort('internetdisconnected');
    });
    await polarPage.reload({ waitUntil: 'networkidle' });
    await polarPage.waitForSelector('#more-menu-btn', { timeout: 8000 });
    await polarPage.click('#more-menu-btn');
    await polarPage.click('[data-menu-pro="1"]');
    await polarPage.waitForSelector('[data-pro-active="1"]', { timeout: 5000 });
    const activeText = await polarPage.locator('[data-pro-active="1"]').innerText();
    assert.ok(activeText.includes('Test Buyer'), `Expected cached holder after offline reload, got ${activeText}`);
    assert.equal(offlinePolarAttempts, 0, 'Cached Pro license should not require Polar network call on reload');

    // Removing license cleanly restores Free gating
    await polarPage.click('[data-pro-remove="1"]');
    await polarPage.waitForSelector('[data-pro-key-input="1"]', { timeout: 5000 });
    await polarPage.keyboard.press('Escape');
    await polarPage.waitForTimeout(60);
    await polarPage.click('#more-menu-btn');
    await polarPage.click('[data-menu-playbooks="1"]');
    await polarPage.waitForSelector('#playbooks-dialog[open]', { timeout: 5000 });
    assert.equal(await polarPage.locator('[data-pb-unlock]').count(), 3, '3 Pro playbooks should re-lock after removing license');
    assert.deepEqual(polarErrors, [], `Unexpected Polar E2E errors: ${polarErrors.join('; ')}`);
    await polarContext.close();

    assert.deepEqual(mobileErrors, [], `Unexpected mobile errors: ${mobileErrors.join('; ')}`);
    assert.deepEqual(errors, [], `Unexpected web app errors: ${errors.join('; ')}`);

    await mobileContext.close();
    await remoteContext.close();
    await viewerContext.close();
    await context.close();
    console.log('ALL WEB APP + HTML EXPORT + PUBLIC URL VIEWER + MOBILE E2E TESTS PASSED!');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
