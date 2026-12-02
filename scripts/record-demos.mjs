import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const distDir = path.resolve('dist');
const demosDir = path.resolve('assets/demos');
const webviewJs = fs.readFileSync(path.join(distDir, 'webview.js'), 'utf8');
const canvasCss = fs.readFileSync(path.join(distDir, 'canvas.css'), 'utf8');
const iconPngB64 = fs.readFileSync(path.join(distDir, 'sc_logo.png')).toString('base64');
const iconDataUri = `data:image/png;base64,${iconPngB64}`;

const VIEWPORT = { width: 1240, height: 724 };
const OUTPUT_WIDTH = 840;
const FPS = 10;

const PRELUDE = `
window.__out = [];
let savedState = null;
window.__hostDoc = JSON.stringify({
  schemaVersion: 2,
  canvasId: 'cv_demo',
  cards: [],
  groups: [],
  edges: [],
  history: [],
});

function demoReply(prompt) {
  if (prompt.includes('collaborative thinking and debate partner')) {
    return JSON.stringify({
      reply: '**Strongest counterargument:** pure async defaults can hide early misalignment.\\n\\n- **Risk:** ambiguous proposals drift for days before review.\\n- **Guardrail:** pair written proposals with a 15-min \`alignment check\` on high-uncertainty decisions.',
      suggestedTitle: 'Hidden Misalignment Risk',
      suggestedSummary: 'Pure async defaults can delay spotting ambiguous proposals unless paired with crisp alignment checkpoints.',
      followUps: ['Which decisions need sync?', 'How do we measure drift?']
    });
  }
  if (prompt.includes('logical skeleton')) {
    return JSON.stringify([
      { title: 'Core Premise', kind: 'claim', text: 'Rebuilding working memory after an interruption costs 3–4x the meeting length.' },
      { title: 'Hidden Assumption', kind: 'assumption', text: 'Written specs must be crisp enough to resolve ambiguity without back-and-forth.' },
      { title: 'Team Implication', kind: 'implication', text: 'Protect 4-hour focus blocks and batch sync reviews into a single daily window.' }
    ]);
  }
  if (prompt.includes('analytical reframing engine') && prompt.includes('</lens>')) {
    return JSON.stringify({
      title: 'Skeptical Stress-Test',
      summary: 'Focus gains disappear if poorly scoped tickets stall teammates waiting on clarifications.',
      body: 'Async defaults only raise output when **decision ownership** and **SLA windows** are explicit:\\n\\n- Unclear specs multiply waiting time.\\n- Fast 10-min huddles beat 20-comment threads.',
      keyPoints: ['Define response SLAs', 'Escalate blocked threads early']
    });
  }
  if (prompt.includes('Score each card along two independent axes')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    const xMatch = prompt.match(/X-axis: "([^"]+)" \\(0\\.0\\) to "([^"]+)" \\(1\\.0\\)/);
    const yMatch = prompt.match(/Y-axis: "([^"]+)" \\(0\\.0\\) to "([^"]+)" \\(1\\.0\\)/);
    const pts = [
      [0.24, 0.86],
      [0.74, 0.82],
      [0.18, 0.56],
      [0.80, 0.46],
      [0.28, 0.22],
      [0.76, 0.20]
    ];
    return JSON.stringify({
      xLow: xMatch ? xMatch[1] : 'Low Effort',
      xHigh: xMatch ? xMatch[2] : 'High Effort',
      yLow: yMatch ? yMatch[1] : 'Low Impact',
      yHigh: yMatch ? yMatch[2] : 'High Impact',
      scores: ids.map((id, i) => ({ cardId: id, x: pts[i % pts.length][0], y: pts[i % pts.length][1] }))
    });
  }
  if (prompt.includes('Classify each card by the semantic criterion')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    const critMatch = prompt.match(/semantic criterion "([^"]+)"/);
    const palette = [
      { accent: 'rose', tag: 'High Risk' },
      { accent: 'amber', tag: 'Medium Risk' },
      { accent: 'teal', tag: 'Low Risk' },
      { accent: 'blue', tag: 'Low Risk' },
      { accent: 'purple', tag: 'Medium Risk' },
      { accent: 'teal', tag: 'Low Risk' }
    ];
    return JSON.stringify({
      criterion: critMatch ? critMatch[1] : 'Risk level',
      items: ids.map((id, i) => ({ cardId: id, accent: palette[i % palette.length].accent, tag: palette[i % palette.length].tag }))
    });
  }
  if (prompt.includes('<group label=')) {
    return JSON.stringify({
      title: 'Group Overview',
      summary: 'Key perspectives on balancing uninterrupted deep work with fast team alignment.'
    });
  }
  return JSON.stringify({ title: 'Note', summary: 'Crisp one-sentence summary.' });
}

window.acquireVsCodeApi = () => ({
  postMessage: (m) => {
    window.__out.push(m);
    if (m.type === 'ready') {
      setTimeout(() => {
        window.postMessage({ type: 'load', text: window.__hostDoc }, '*');
        window.postMessage({
          type: 'config',
          config: {
            modelLabel: 'Demo Mode (Offline)',
            modelAvailable: true,
            isDemo: true,
            maxConcurrentRequests: 3,
            theme: window.__demoTheme || 'auto',
          },
        }, '*');
      }, 15);
      return;
    }
    if (m.type === 'setTheme') {
      window.__demoTheme = m.theme || 'auto';
      return;
    }
    if (m.type === 'edit') {
      window.__hostDoc = m.text;
      return;
    }
    if (m.type === 'save') {
      if (typeof m.text === 'string') window.__hostDoc = m.text;
      setTimeout(() => window.postMessage({ type: 'saved' }, '*'), 15);
      return;
    }
    if (m.type === 'llm') {
      setTimeout(() => {
        window.postMessage({ type: 'llm', id: m.id, text: demoReply(m.prompt) }, '*');
      }, 40);
    }
  },
  getState: () => savedState,
  setState: (s) => { savedState = s; },
});
`;

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
:root {
  --vscode-editor-background: #141923;
  --vscode-editor-foreground: #e2e8f0;
  --vscode-descriptionForeground: #8b9bb4;
  --vscode-textLink-foreground: #58a6ff;
  --vscode-editorWidget-background: #1c2433;
  --vscode-panel-border: rgba(148, 163, 184, 0.24);
}
${canvasCss}
#demo-cursor {
  position: fixed;
  left: -40px;
  top: -40px;
  width: 20px;
  height: 20px;
  margin-left: -10px;
  margin-top: -10px;
  border-radius: 50%;
  border: 2px solid var(--acc, rgba(125, 196, 255, 0.95));
  background: color-mix(in srgb, var(--acc, #58a6ff) 24%, transparent);
  box-shadow: 0 0 12px color-mix(in srgb, var(--acc, #58a6ff) 45%, transparent);
  pointer-events: none;
  z-index: 99999;
  transition: transform 0.08s ease;
}
#demo-cursor.clicking {
  transform: scale(0.75);
  background: color-mix(in srgb, var(--acc, #58a6ff) 55%, transparent);
}
</style>
</head>
<body>
<div id="app" data-logo="${iconDataUri}"></div>
<div id="demo-cursor"></div>
<script>${PRELUDE}</script>
<script>${webviewJs}</script>
</body>
</html>`;

class FrameRecorder {
  constructor(page, dir) {
    this.page = page;
    this.dir = dir;
    this.count = 0;
    this.cx = VIEWPORT.width / 2;
    this.cy = VIEWPORT.height / 2;
    fs.mkdirSync(dir, { recursive: true });
  }

  framePath(idx) {
    return path.join(this.dir, `frame_${String(idx).padStart(4, '0')}.png`);
  }

  async snap() {
    this.count += 1;
    await this.page.screenshot({ path: this.framePath(this.count), type: 'png' });
    return this.framePath(this.count);
  }

  /** Capture 1 fresh PNG and duplicate it `frames` times for zero-jitter crisp static holds. */
  async hold(frames) {
    if (frames <= 0) return;
    const src = await this.snap();
    for (let i = 1; i < frames; i++) {
      this.count += 1;
      fs.copyFileSync(src, this.framePath(this.count));
    }
  }

  /** Capture real-time animation frames (e.g. CSS glide/transitions) every ~65ms. */
  async recordMotion(frames, stepMs = 65) {
    for (let i = 0; i < frames; i++) {
      await this.page.waitForTimeout(stepMs);
      await this.snap();
    }
  }

  async setCursor(x, y, clicking = false) {
    this.cx = x;
    this.cy = y;
    await this.page.evaluate(
      ({ x, y, clicking }) => {
        const el = document.getElementById('demo-cursor');
        if (!el) return;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.classList.toggle('clicking', clicking);
      },
      { x, y, clicking }
    );
  }

  async hideCursor() {
    await this.setCursor(-60, -60, false);
  }

  async moveTo(x, y, steps = 7) {
    const sx = this.cx;
    const sy = this.cy;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const nx = sx + (x - sx) * ease;
      const ny = sy + (y - sy) * ease;
      await this.setCursor(nx, ny, false);
      await this.page.mouse.move(nx, ny);
      await this.snap();
    }
  }

  async clickSelector(selector, { moveSteps = 6, settleFrames = 2 } = {}) {
    const loc = this.page.locator(selector).first();
    await loc.waitFor({ state: 'visible', timeout: 8000 });
    const box = await loc.boundingBox();
    if (!box) throw new Error(`No boundingBox for ${selector}`);
    const tx = box.x + box.width / 2;
    const ty = box.y + box.height / 2;
    await this.moveTo(tx, ty, moveSteps);
    await this.setCursor(tx, ty, true);
    await this.snap();
    await loc.click();
    await this.page.waitForTimeout(60);
    await this.setCursor(tx, ty, false);
    if (settleFrames > 0) await this.recordMotion(settleFrames, 60);
    return { x: tx, y: ty };
  }

  async dragFromSelector(selector, dx, dy, { moveSteps = 6, dragSteps = 10, shift = false } = {}) {
    const loc = this.page.locator(selector).first();
    await loc.waitFor({ state: 'visible', timeout: 8000 });
    const box = await loc.boundingBox();
    if (!box) throw new Error(`No boundingBox for ${selector}`);
    const sx = box.x + box.width / 2;
    const sy = box.y + box.height / 2;
    await this.moveTo(sx, sy, moveSteps);
    if (shift) await this.page.keyboard.down('Shift');
    await this.setCursor(sx, sy, true);
    await this.page.mouse.down();
    await this.snap();
    for (let i = 1; i <= dragSteps; i++) {
      const t = i / dragSteps;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const nx = sx + dx * ease;
      const ny = sy + dy * ease;
      await this.page.mouse.move(nx, ny);
      await this.setCursor(nx, ny, true);
      await this.snap();
    }
    await this.page.mouse.up();
    if (shift) await this.page.keyboard.up('Shift');
    await this.setCursor(sx + dx, sy + dy, false);
    await this.recordMotion(2, 60);
  }
}

function encodeCrispGif(framesDir, outputPath) {
  // Zero-afterimage GIF encoding:
  // 1. reserve_transparent=0: no transparent color index at all
  // 2. diff_mode=none + -gifflags -transdiff: every frame overwrites the full opaque canvas
  // 3. bayer ordered dithering: zero dark-background shimmer and sharp UI text
  const filter =
    `scale=${OUTPUT_WIDTH}:-1:flags=lanczos,split[s0][s1];` +
    `[s0]palettegen=max_colors=256:reserve_transparent=0:stats_mode=full[p];` +
    `[s1][p]paletteuse=dither=bayer:bayer_scale=2:diff_mode=none`;

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-framerate',
      String(FPS),
      '-i',
      path.join(framesDir, 'frame_%04d.png'),
      '-vf',
      filter,
      '-gifflags',
      '-transdiff',
      '-loop',
      '0',
      outputPath,
    ],
    { stdio: 'pipe' }
  );
  const sz = fs.statSync(outputPath).size;
  console.log(`Encoded ${path.basename(outputPath)} (${(sz / 1024).toFixed(0)} KB)`);
}

async function openFreshPage(browser, theme = 'auto') {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.addInitScript(t => {
    window.__demoTheme = t;
  }, theme);
  await page.setContent(HTML, { waitUntil: 'load' });
  await page.waitForSelector('#bar');
  await page.waitForTimeout(150);
  return { ctx, page };
}

async function dismissToastIfVisible(page) {
  await page.evaluate(() => {
    const t = document.getElementById('toast');
    if (t) t.classList.remove('on');
  });
}

async function recordOpticalZoomAndLenses(browser, tmpRoot) {
  const { ctx, page } = await openFreshPage(browser, 'auto');
  const rec = new FrameRecorder(page, path.join(tmpRoot, 'optical'));

  // Load Distributed System Design demo cleanly
  await page.click('#e3');
  await page.waitForSelector('[data-load-demo="architecture"]');
  await page.click('[data-load-demo="architecture"]');
  await page.waitForSelector('.card');
  await page.waitForTimeout(350);
  await dismissToastIfVisible(page);
  await rec.hideCursor();

  // Start cleanly on Summary view framed around the core architecture cards & Stress-Test tray
  await page.evaluate(() => {
    window.__SC__.setView({ S: 0.78, PX: 42, PY: 74 });
  });
  await page.waitForTimeout(120);
  await rec.hold(10);

  // 1. Click Abstract zoom tier
  await rec.clickSelector('[data-zoom-tier="abstract"]', { moveSteps: 6, settleFrames: 3 });
  await rec.hold(12);

  // 2. Click Summary zoom tier and frame cleanly at 0.78x so lenses & Stress-Test tray are sharp
  await rec.clickSelector('[data-zoom-tier="summary"]', { moveSteps: 5, settleFrames: 3 });
  await page.evaluate(() => {
    window.__SC__.setView({ S: 0.78, PX: 42, PY: 74 });
  });
  await rec.recordMotion(2, 50);
  await rec.hold(8);

  // 3. Flip through In-Place Lenses on the first card ("Async Protects Deep Work")
  await rec.clickSelector('.card [data-lens-next="1"]', { moveSteps: 6, settleFrames: 2 });
  await rec.hold(13);
  await rec.clickSelector('.card [data-lens-next="1"]', { moveSteps: 3, settleFrames: 2 });
  await rec.hold(13);

  // 4. Open Lenses picker to showcase the 9 grounded Persona Lenses
  await rec.clickSelector('.card [data-a="lens"]', { moveSteps: 5, settleFrames: 2 });
  await rec.hold(12);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);

  // 5. Select first card & zoom into Detail tier to show editable prose + Focus Breadcrumb
  await page.evaluate(() => {
    const cards = window.__SC__.getDoc().cards;
    if (cards[0]) {
      window.__SC__.selectCards([cards[0].id]);
    }
  });
  await rec.clickSelector('[data-zoom-tier="detail"]', { moveSteps: 6, settleFrames: 3 });
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    if (c) {
      const S = 1.62;
      window.__SC__.setView({
        S,
        PX: window.innerWidth / 2 - (c.x + (c.width || 380) / 2) * S,
        PY: window.innerHeight / 2 - (c.y + 115) * S,
      });
    }
  });
  await rec.recordMotion(2, 50);
  await rec.hold(14);

  // 6. Return cleanly to Summary framing for a seamless loop
  await rec.clickSelector('[data-zoom-tier="summary"]', { moveSteps: 6, settleFrames: 3 });
  await page.evaluate(() => {
    window.__SC__.setView({ S: 0.78, PX: 42, PY: 74 });
  });
  await rec.recordMotion(2, 50);
  await rec.hideCursor();
  await rec.hold(8);

  await ctx.close();
  encodeCrispGif(rec.dir, path.join(demosDir, 'optical-zoom-and-lenses.gif'));
}

async function recordListImportAndQuadrants(browser, tmpRoot) {
  const { ctx, page } = await openFreshPage(browser, 'warm-editorial');
  const rec = new FrameRecorder(page, path.join(tmpRoot, 'quadrants'));

  // Start briefly on the clean empty welcome screen (in Warm Editorial theme!)
  await rec.hideCursor();
  await rec.hold(6);

  // Trigger Markdown checklist import via host message (same as pasting/importing a .md checklist)
  const mdList = `# Opening a Neighborhood Bakery

## Before Opening Day
- [x] Finalize 8 daily sourdough & pastry staples
- [ ] Pass health inspection & business permits
- [ ] Lock in local flour, butter & coffee suppliers

## Launch & First Customers
- [x] Set up counter tap-to-pay checkout
- [ ] Design sidewalk sign & stamped pastry boxes
- [ ] Host friends & neighbors soft opening
`;

  await page.evaluate(text => {
    window.postMessage(
      {
        type: 'importText',
        text,
        name: 'bakery-opening.md',
        src: { type: 'file', uri: 'bakery-opening.md', title: 'bakery-opening.md' },
      },
      '*'
    );
  }, mdList);
  await page.waitForSelector('[data-imp-confirm="1"]');
  await rec.recordMotion(3, 60);
  await rec.hold(16);

  // Click Import 6 notes
  await rec.clickSelector('[data-imp-confirm="1"]', { moveSteps: 7, settleFrames: 5 });
  await page.waitForSelector('.card');
  await page.waitForTimeout(250);
  await dismissToastIfVisible(page);
  // Click Keep on dismiss banner so bottom stays uncluttered
  const keepBtn = page.locator('#dismiss-banner button[aria-label="Keep"]');
  if (await keepBtn.isVisible()) {
    await keepBtn.click();
    await page.waitForTimeout(80);
  }
  await rec.hold(14);

  // Switch to Arrange Mode
  await rec.clickSelector('[data-mode="arrange"]', { moveSteps: 8, settleFrames: 3 });
  await rec.hold(10);

  // Open 2D Quadrant sheet & choose Effort x Impact
  await rec.clickSelector('[data-arr="quadrant"]', { moveSteps: 7, settleFrames: 3 });
  await rec.hold(12);
  await rec.clickSelector('[data-quad-go="1"]', { moveSteps: 6, settleFrames: 6 });
  await page.waitForTimeout(320);
  await dismissToastIfVisible(page);
  // Give all 4 quadrant axis labels generous breathing room inside the viewport
  await page.evaluate(() => {
    const v = window.__SC__.getView();
    const s = v.S * 0.86;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const wx = (cx - v.PX) / v.S;
    const wy = (cy - v.PY) / v.S;
    window.__SC__.setView({ S: s, PX: cx - wx * s, PY: cy + 28 - wy * s });
  });
  await rec.recordMotion(3, 60);
  await rec.hold(12);

  // Apply semantic Color Accent (Risk level)
  await rec.clickSelector('[data-arr="accent-menu"]', { moveSteps: 6, settleFrames: 2 });
  await rec.hold(8);
  await rec.clickSelector('[data-accent-preset="Risk level"]', { moveSteps: 5, settleFrames: 4 });
  await page.waitForTimeout(220);
  await dismissToastIfVisible(page);
  await rec.hold(12);

  // Save as New View
  await rec.clickSelector('[data-arr="save-view"]', { moveSteps: 6, settleFrames: 3 });
  await page.waitForSelector('[data-view-select]');
  await page.waitForTimeout(220);
  await dismissToastIfVisible(page);
  await page.evaluate(() => {
    const v = window.__SC__.getView();
    const s = v.S * 0.90;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const wx = (cx - v.PX) / v.S;
    const wy = (cy - v.PY) / v.S;
    window.__SC__.setView({ S: s, PX: cx - wx * s, PY: cy + 24 - wy * s });
  });
  await rec.hold(12);

  // Toggle back to Concept Map and return to Quadrant view
  const firstId = await page.locator('[data-view-select]').nth(0).getAttribute('data-view-select');
  const secondId = await page.locator('[data-view-select]').nth(1).getAttribute('data-view-select');
  if (firstId) {
    await rec.clickSelector(`[data-view-select="${firstId}"]`, { moveSteps: 5, settleFrames: 4 });
    await page.waitForTimeout(200);
    await rec.hold(10);
  }
  if (secondId) {
    await rec.clickSelector(`[data-view-select="${secondId}"]`, { moveSteps: 5, settleFrames: 4 });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      const v = window.__SC__.getView();
      const s = v.S * 0.90;
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const wx = (cx - v.PX) / v.S;
      const wy = (cy - v.PY) / v.S;
      window.__SC__.setView({ S: s, PX: cx - wx * s, PY: cy + 24 - wy * s });
    });
    await rec.hideCursor();
    await rec.hold(12);
  }

  await ctx.close();
  encodeCrispGif(rec.dir, path.join(demosDir, 'list-import-and-quadrants.gif'));
}

async function recordUnfoldTrayAndDebate(browser, tmpRoot) {
  const { ctx, page } = await openFreshPage(browser);
  const rec = new FrameRecorder(page, path.join(tmpRoot, 'unfold'));

  // Seed a super-clean 2-card canvas focused on deep work vs alignment
  const seedDoc = {
    schemaVersion: 2,
    canvasId: 'cv_unfold',
    goal: 'Design a calm hybrid engineering culture',
    cards: [
      {
        id: 'c_async',
        kind: 'note',
        x: 90,
        y: 190,
        width: 400,
        title: 'Async Protects Deep Work',
        summary: 'Written asynchronous defaults eliminate fragmented calendars and let engineers stay in uninterrupted flow.',
        status: 'ready',
        attributes: { accent: 'teal', role: 'Core Claim' },
        parts: [
          {
            id: 'p_1',
            text: 'Written asynchronous defaults eliminate fragmented calendars and let engineers stay in uninterrupted flow.',
            source: null,
          },
        ],
      },
      {
        id: 'c_sync',
        kind: 'note',
        x: 90,
        y: 430,
        width: 400,
        title: 'Intentional Sync Rituals',
        summary: 'Short daily alignment windows resolve ambiguity early without fracturing maker schedules.',
        status: 'ready',
        attributes: { accent: 'blue', role: 'Guardrail' },
        parts: [
          {
            id: 'p_2',
            text: 'Short daily alignment windows resolve ambiguity early without fracturing maker schedules.',
            source: null,
          },
        ],
      },
    ],
    groups: [],
    edges: [],
    history: [],
  };

  await page.evaluate(doc => {
    window.__hostDoc = JSON.stringify(doc);
    window.postMessage({ type: 'load', text: window.__hostDoc }, '*');
  }, seedDoc);
  await page.waitForSelector('.card[data-id="c_async"]');
  await page.evaluate(() => {
    window.__SC__.setView({ S: 0.88, PX: 40, PY: 20 });
  });
  await page.waitForTimeout(200);
  await rec.hideCursor();
  await rec.hold(12);

  // 1. Unfold -> Logic on c_async
  await rec.clickSelector('.card[data-id="c_async"] [data-a="unfold"]', { moveSteps: 7, settleFrames: 3 });
  await rec.hold(8);
  await rec.clickSelector('.card[data-id="c_async"] [data-a="l:logic"]', { moveSteps: 5, settleFrames: 4 });
  await page.waitForSelector('[data-preview-drawer="1"]');
  await rec.hold(10);

  // Check all 3 items in Preview & Pick
  const checks = page.locator('[data-preview-drawer="1"] input[type="checkbox"]');
  const checkCount = await checks.count();
  for (let i = 0; i < checkCount; i++) {
    const box = await checks.nth(i).boundingBox();
    if (box) {
      await rec.moveTo(box.x + box.width / 2, box.y + box.height / 2, 4);
      await checks.nth(i).click();
      await rec.snap();
    }
  }
  await rec.hold(8);

  // Click Place 3 cards
  await rec.clickSelector('[data-preview-drawer="1"] [data-p="place"]', { moveSteps: 5, settleFrames: 5 });
  await page.waitForSelector('[data-tray-drag="c_async"]');
  // Dismiss the "Placed 3 new cards" banner cleanly
  const keepBtn = page.locator('#dismiss-banner button[aria-label="Keep"]');
  if (await keepBtn.isVisible()) {
    await keepBtn.click();
    await page.waitForTimeout(80);
  }
  await page.evaluate(() => window.__SC__.setView({ S: 0.78, PX: 48, PY: 74 }));
  await page.waitForTimeout(150);
  await rec.hold(10);

  // 2. Drag the Unfolded tray header smoothly to move all 3 unfolded notes together
  await rec.dragFromSelector('[data-tray-drag="c_async"]', 44, 18, { moveSteps: 6, dragSteps: 10 });
  await rec.hold(10);

  // 3. Multi-select c_async + c_sync to show v0.2.4 SelectionBar (with Link & Color!) and create a manual Link
  await page.evaluate(() => window.__SC__.selectCards(['c_async', 'c_sync']));
  await page.waitForSelector('[data-sel="link"]');
  await rec.recordMotion(3, 60);
  await rec.hold(11);
  await rec.clickSelector('[data-sel="link"]', { moveSteps: 6, settleFrames: 4 });
  await dismissToastIfVisible(page);
  await rec.hold(10);

  // Clear multi-selection cleanly before opening Ask & Debate so bottom stays uncluttered
  await page.evaluate(() => window.__SC__.selectCards([]));
  await page.waitForTimeout(60);

  // 4. Open Ask & Debate drawer on c_async and show rich Markdown reply + Spawn card
  await rec.clickSelector('.card[data-id="c_async"] [data-a="thread"]', { moveSteps: 6, settleFrames: 4 });
  await page.waitForSelector('[data-thread-input="1"]');
  await rec.hold(6);

  const inputLoc = page.locator('[data-thread-input="1"]');
  const inputBox = await inputLoc.boundingBox();
  if (inputBox) {
    await rec.moveTo(inputBox.x + 80, inputBox.y + inputBox.height / 2, 5);
  }
  await inputLoc.fill('What is the strongest counterargument?');
  await rec.snap();
  await rec.hold(5);
  await rec.clickSelector('[data-thread-send="1"]', { moveSteps: 5, settleFrames: 4 });
  await page.waitForSelector('[data-thread-spawn]');
  await rec.hold(16);

  // Spawn counterpoint card onto canvas
  await rec.clickSelector('[data-thread-spawn]', { moveSteps: 5, settleFrames: 4 });
  await page.waitForTimeout(120);
  await dismissToastIfVisible(page);
  await rec.hideCursor();
  await rec.hold(14);

  await ctx.close();
  encodeCrispGif(rec.dir, path.join(demosDir, 'unfold-tray-and-debate.gif'));
}

async function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-demo-frames-'));
  const browser = await chromium.launch({ headless: true });
  try {
    await recordOpticalZoomAndLenses(browser, tmpRoot);
    await recordListImportAndQuadrants(browser, tmpRoot);
    await recordUnfoldTrayAndDebate(browser, tmpRoot);
  } finally {
    await browser.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
