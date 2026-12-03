import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const distDir = path.resolve('dist');
const webviewJs = fs.readFileSync(path.join(distDir, 'webview.js'), 'utf8');
const canvasCss = fs.readFileSync(path.join(distDir, 'canvas.css'), 'utf8');
const iconPngB64 = fs.readFileSync(path.join(distDir, 'sc_logo.png')).toString('base64');
const iconDataUri = `data:image/png;base64,${iconPngB64}`;
const pkgVersion = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')).version;

const PRELUDE = `
window.__out = [];
let savedState = null;
window.__failCode = null;
window.__hostDoc = JSON.stringify({
  schemaVersion: 2,
  canvasId: 'cv_wv',
  cards: [],
  groups: [],
  edges: [],
  history: [],
});

function fakeReply(prompt) {
  if (prompt.includes('</canvas_data>') && !prompt.includes('semantic reading engine')) {
    return '# Synthesized Spec\\n\\n## Overview\\n\\nClean synthesized prose from the canvas.';
  }
  if (prompt.includes('semantic search engine') && prompt.includes('</lens>')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    return JSON.stringify({
      matches: ids.length > 0 ? [{ cardId: ids[0], score: 0.91, reason: 'Matches core concept semantically' }] : []
    });
  }
  if (prompt.includes("Continue or complete the user's draft")) {
    return JSON.stringify({
      continuation: 'Next concrete step: instrument p95 latency and roll out behind a feature flag.',
      rationale: 'Completes the draft with verification steps'
    });
  }
  if (prompt.includes('collaborative thinking and debate partner')) {
    if (prompt.includes('TEST_MARKDOWN_XSS')) {
      return JSON.stringify({
        reply: '**Bold insight** using \`code()\`:\u005cn\u005cn- First bullet point\u005cn- Second bullet ' + '<' + 'script>window.__xssFired=true<' + '/script>',
        suggestedTitle: 'Formatted Reply',
        suggestedSummary: 'Validates safe markdown rendering.',
        followUps: ['Drill deeper']
      });
    }
    return JSON.stringify({
      reply: 'Pushing back: what if coordination latency, not focus time, is the true constraint?',
      suggestedTitle: 'Coordination Constraint',
      suggestedSummary: 'Tests whether coordination latency outweighs focus gains.',
      followUps: ['How would you test this in one sprint?', 'Which team feels the pain first?']
    });
  }
  if (prompt.includes('Scan the cards below for conflicting claims')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    return JSON.stringify({
      contradictions: ids.length >= 2 ? [{ cardIds: [ids[0], ids[1]], tension: 'Supply vs demand', reason: 'One argues for capacity while the other argues for cutting trips.' }] : []
    });
  }
  if (prompt.includes('Identify the missing concept, hidden prerequisite')) {
    return JSON.stringify({
      title: 'Mode Shift Policy',
      summary: 'Policy incentives bridge capacity limits and remote demand reduction.',
      body: 'Connecting infrastructure limits to remote work requires coordinated policy.',
      relation: 'hidden prerequisite'
    });
  }
  if (prompt.includes('Distill the following group of related notes')) {
    const partIds = [...prompt.matchAll(/partId="([^"]+)"/g)].map(m => m[1]);
    return JSON.stringify({
      title: 'Unified Urban Strategy',
      summary: 'Urban systems require balancing capacity and demand. Policy aligns both levers.',
      themes: ['urban-form', 'policy'],
      unresolved: ['funding priority'],
      attributions: [{ sentenceIndex: 0, partIds: partIds.slice(0, 2) }]
    });
  }
  if (prompt.includes('thumbnail illustration representing this idea as SVG')) {
    return '<svg viewBox="0 0 120 80"><rect width="120" height="80" fill="#e4ebff"/><circle cx="60" cy="40" r="20" fill="#2f5bea"/></svg>';
  }
  if (prompt.includes('semantic reading engine') && prompt.includes('</canvas_data>')) {
    return JSON.stringify({
      documentTitle: 'Urban Systems Essay',
      overview: 'Four distilled conceptual pillars from the article.',
      concepts: [
        { title: 'Capacity Lag', summary: 'Growth outpaces transit buildout.', text: 'Detailed prose on capacity lag.' },
        { title: 'Demand Shifting', summary: 'Remote work trims peak trips.', text: 'Detailed prose on remote work.' },
        { title: 'Density Fit', summary: 'Modes must match urban form.', text: 'Detailed prose on urban density.' },
        { title: 'Policy Tradeoffs', summary: 'Funding determines adoption speed.', text: 'Detailed prose on policy.' }
      ]
    });
  }
  if (prompt.includes('Dissect the text into exactly')) {
    const m = prompt.match(/exactly (\\d+)/);
    const n = m ? Number(m[1]) : 3;
    return 'Sure:\\n' + JSON.stringify(Array.from({ length: n }, (_, i) => ({
      title: 'Part ' + (i + 1), kind: 'claim', text: 'Atomic idea ' + (i + 1) + '.'
    })));
  }
  if (prompt.includes('logical skeleton')) {
    return JSON.stringify([
      { title: 'Premise', kind: 'claim', text: 'Core premise.' },
      { title: 'Assumption', kind: 'assumption', text: 'Hidden assumption.' },
      { title: 'Implication', kind: 'implication', text: 'Key implication.' }
    ]);
  }
  if (prompt.includes('counter-examples, edge conditions')) {
    return JSON.stringify([
      { title: 'Scale Limit', kind: 'failure_mode', text: 'Breaks down at high load.' },
      { title: 'Edge Case', kind: 'edge_case', text: 'Fails when assumptions shift.' }
    ]);
  }
  if (prompt.includes('key concrete elements')) {
    return JSON.stringify([
      { title: 'Term', kind: 'term', text: 'Key term.' },
      { title: 'Open Question', kind: 'question', text: 'What is missing?' }
    ]);
  }
  if (prompt.includes('concrete, specific, distinct examples')) {
    return JSON.stringify([
      { title: 'Example One', kind: 'example', text: 'First concrete example.' },
      { title: 'Example Two', kind: 'example', text: 'Second concrete example.' }
    ]);
  }
  if (prompt.includes('analytical reframing engine') && prompt.includes('</lens>')) {
    const isRisk = /(operational risks|seasoned practitioner)/i.test(prompt);
    return JSON.stringify({
      title: isRisk ? 'Operational Risk View' : 'Inverted Claim',
      summary: isRisk ? 'Key rollout risk surfaced.' : 'Opposing takeaway.',
      body: isRisk ? 'Dependencies can stall adoption.' : 'The inverted perspective.',
      keyPoints: ['Point 1', 'Point 2']
    });
  }
  if (prompt.includes('Group the cards below by meaning')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    const half = Math.max(1, Math.ceil(ids.length / 2));
    return JSON.stringify({
      clusters: [
        { label: 'Group A', cardIds: ids.slice(0, half) },
        { label: 'Group B', cardIds: ids.slice(half) }
      ].filter(g => g.cardIds.length > 0),
      merge: ids.length > 1 ? [{ cardIds: [ids[0], ids[1]], reason: 'Complementary claims worth synthesizing.' }] : []
    });
  }
  if (prompt.includes('Score each card along two independent axes')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    const xMatch = prompt.match(/X-axis: "([^"]+)" \\(0\\.0\\) to "([^"]+)" \\(1\\.0\\)/);
    const yMatch = prompt.match(/Y-axis: "([^"]+)" \\(0\\.0\\) to "([^"]+)" \\(1\\.0\\)/);
    const pts = [[0.18, 0.84], [0.82, 0.78], [0.22, 0.2], [0.78, 0.18]];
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
      { accent: 'teal', tag: 'Low Risk' },
      { accent: 'amber', tag: 'Medium Risk' },
      { accent: 'rose', tag: 'High Risk' }
    ];
    return JSON.stringify({
      criterion: critMatch ? critMatch[1] : 'Risk level',
      items: ids.map((id, i) => ({ cardId: id, accent: palette[i % palette.length].accent, tag: palette[i % palette.length].tag }))
    });
  }
  if (prompt.includes('Score each card')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    const specMatch = prompt.match(/spectrum "([^"]+)" \\(0\\.0\\) to "([^"]+)" \\(1\\.0\\)/);
    return JSON.stringify({
      low: specMatch ? specMatch[1] : 'Abstract',
      high: specMatch ? specMatch[2] : 'Concrete',
      scores: ids.map((id, i) => ({ cardId: id, value: ids.length > 1 ? i / (ids.length - 1) : 0.5 }))
    });
  }
  if (/\\b(SYNTHESIZE|COMPARE|RESOLVE)\\b/.test(prompt)) {
    const partIds = [...prompt.matchAll(/partId="([^"]+)"/g)].map(m => m[1]);
    return 'Here is JSON:\\n' + JSON.stringify({
      title: 'Merged Concept',
      summary: 'First sentence. Second sentence.',
      themes: ['shared-theme'],
      agreements: ['common-goal'],
      divergences: ['trade-off'],
      unresolved: ['open-tension'],
      attributions: [
        { sentenceIndex: 0, partIds: partIds.slice(0, 1) },
        { sentenceIndex: 1, partIds: partIds }
      ]
    });
  }
  if (prompt.includes('<group label=')) {
    return JSON.stringify({ title: 'Group Overview', summary: 'Cohesive group overview.' });
  }
  return JSON.stringify({ title: 'Abstract Concept', summary: 'One-sentence abstraction.' });
}

window.acquireVsCodeApi = () => ({
  postMessage: (m) => {
    window.__out.push(m);
    // Mirror real VS Code host: EVERY 'ready' message immediately sends back the current host doc!
    if (m.type === 'ready') {
      setTimeout(() => {
        window.postMessage({ type: 'load', text: window.__hostDoc }, '*');
      }, 10);
      return;
    }
    if (m.type === 'edit') {
      window.__hostDoc = m.text;
      return;
    }
    if (m.type === 'save') {
      if (typeof m.text === 'string') window.__hostDoc = m.text;
      setTimeout(() => window.postMessage({ type: 'saved' }, '*'), 10);
      return;
    }
    if (m.type === 'llm') {
      setTimeout(() => {
        if (window.__failCode) {
          window.postMessage({ type: 'llm', id: m.id, error: 'failed', code: window.__failCode }, '*');
          return;
        }
        window.postMessage({ type: 'llm', id: m.id, text: fakeReply(m.prompt) }, '*');
      }, 15);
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
  --vscode-editor-background: #1e1e1e;
  --vscode-editor-foreground: #cccccc;
  --vscode-textLink-foreground: #4fc1ff;
  --vscode-descriptionForeground: #999999;
  --vscode-editorWidget-background: #252526;
}
${canvasCss}
</style>
</head>
<body>
<div id="app" data-logo="${iconDataUri}"></div>
<script>${PRELUDE}</script>
<script>${webviewJs}</script>
</body>
</html>`;

let pass = 0;
let fail = 0;
const log = [];
const ok = (name, cond, detail = '') => {
  if (cond) pass += 1;
  else fail += 1;
  log.push(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + detail}`);
};

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 760 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setContent(HTML);
  await page.waitForTimeout(100);
  return { page, errs };
}

const sendHost = (p, m) => p.evaluate(msg => window.postMessage(msg, '*'), m);
const outs = (p, type) => p.evaluate(t => window.__out.filter(m => m.type === t), type);

async function dragCards(page, idxA, idxB) {
  const rects = await page.evaluate(([a, b]) => {
    const els = [...document.querySelectorAll('.card')];
    const ra = els[a].getBoundingClientRect();
    const rb = els[b].getBoundingClientRect();
    return { a: [ra.x, ra.y], b: [rb.x, rb.y, rb.width, rb.height] };
  }, [idxA, idxB]);
  await page.mouse.move(rects.a[0] + 40, rects.a[1] + 20);
  await page.mouse.down();
  await page.mouse.move(rects.b[0] + rects.b[2] / 2, rects.b[1] + rects.b[3] / 2, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(100);
}

const emptyV2 = JSON.stringify({
  schemaVersion: 2,
  canvasId: 'cv_wv',
  cards: [],
  groups: [],
  edges: [],
  history: [],
});

const defaultConfig = {
  modelLabel: 'GPT-4o',
  modelAvailable: true,
  isDemo: false,
  maxConcurrentRequests: 2,
  lensPresets: [
    { id: 'curious-9yo', label: 'Curious 9-Year-Old', prompt: 'Ask "why does that have to be true?" repeatedly.' },
    { id: 'skeptical-reviewer', label: 'Skeptical Reviewer', prompt: 'Stress-test reasoning and flag weak evidence.' },
    { id: 'thoughtful-contrarian', label: 'Thoughtful Contrarian', prompt: 'Build the strongest case for the opposite conclusion.' },
    { id: 'outside-reader', label: 'Outside Reader', prompt: 'Flag insider jargon and missing context.' },
    { id: 'patient-teacher', label: 'Patient Teacher', prompt: 'Translate into an intuitive mental model or analogy.' },
    { id: 'strict-editor', label: 'Strict Editor', prompt: 'Strip hedging and filler down to the sharpest claim.' },
    { id: 'seasoned-practitioner', label: 'Seasoned Practitioner', prompt: 'Test as a seasoned practitioner against real-world execution risks.' },
    { id: 'systems-thinker', label: 'Systems Thinker', prompt: 'Trace dependencies, feedback loops, and second-order effects.' },
    { id: 'future-historian', label: 'Future Historian', prompt: 'Look back ten years from now on what endured.' },
  ],
};

(async () => {
  const browser = await chromium.launch();
  let { page, errs } = await openPage(browser);

  ok('sends ready on start', (await outs(page, 'ready')).length === 1);
  await sendHost(page, { type: 'load', text: emptyV2 });
  await sendHost(page, { type: 'config', config: defaultConfig });
  await page.waitForTimeout(60);

  // Dot-grid background + logo + About modal + prominent Edit/Arrange mode toggle + compact bottom-right zoom pill
  ok(
    'displays PNG logo on empty canvas and toolbar, and opens About modal',
    await page.evaluate(() =>
      Boolean(document.querySelector('#empty img.empty-logo')) &&
      Boolean(document.querySelector('#brand-btn img'))
    )
  );
  await page.click('#brand-btn');
  await page.waitForTimeout(50);
  ok(
    'About modal opens with logo, version, and keyboard shortcuts',
    await page.evaluate((ver) =>
      Boolean(document.getElementById('about-sheet')) &&
      (document.getElementById('about-sheet')?.textContent || '').includes(`v${ver}`),
      pkgVersion
    )
  );
  await page.click('[data-about-ok="1"]');
  await page.waitForTimeout(40);

  ok(
    'uses subtle radial-gradient dot grid, Edit/Arrange toggle, and compact right zoom pill',
    await page.evaluate(() => {
      const viewEl = document.getElementById('view');
      const bg = getComputedStyle(viewEl).backgroundImage;
      const beforeBg = getComputedStyle(viewEl, '::before').backgroundImage;
      const editBtn = document.querySelector('[data-mode="edit"]');
      const arrBtn = document.querySelector('[data-mode="arrange"]');
      const zbRect = document.getElementById('zb').getBoundingClientRect();
      return (
        (bg.includes('radial-gradient') || beforeBg.includes('radial-gradient')) &&
        Boolean(editBtn) &&
        Boolean(arrBtn) &&
        zbRect.width < 360 &&
        zbRect.left > window.innerWidth / 2
      );
    })
  );

  // Regression test: clicking + Note on empty canvas MUST keep the note (ready sent strictly ONCE!)
  // AND show explicit ✓ Done button while editing!
  await page.click('#e1');
  await page.waitForTimeout(120);
  ok(
    'clicking + Note on empty canvas persists card, shows Done tick while editing, and never re-fires ready',
    (await outs(page, 'ready')).length === 1 &&
      (await page.evaluate(() =>
        window.__SC__.getDoc().cards.length === 1 &&
        !document.getElementById('empty') &&
        Boolean(document.querySelector('[data-edit-done="part"]'))
      ))
  );
  await page.click('[data-edit-done="part"]');
  await page.waitForTimeout(150);
  ok(
    'clicking Done tick finishes editing and hides Done button',
    await page.evaluate(() => !document.querySelector('[data-edit-done="part"]'))
  );

  // Save, Copy Markdown, Synthesize to Markdown, and Clear Canvas
  await page.click('#save-btn');
  await page.waitForTimeout(80);
  ok('Save button sends save message and clears unsaved indicator', (await outs(page, 'save')).length === 1);

  await page.click('#more-menu-btn');
  await page.click('[data-exp="copy-md"]');
  ok('Copy as Markdown posts copyText with markdown content', (await outs(page, 'copyText')).some(m => m.text.includes('# Semantic Canvas')));

  await page.click('#more-menu-btn');
  await page.click('[data-exp="synthesize"]');
  await page.click('[data-exp-confirm="1"]');
  await page.waitForTimeout(120);
  ok('Synthesize to Markdown opens unsaved markdown tab via openMarkdown', (await outs(page, 'openMarkdown')).some(m => m.content.includes('# Synthesized Spec')));

  await page.click('#more-menu-btn');
  await page.click('[data-exp="synthesize"]');
  await page.click('[data-exp-save-file="1"]');
  await page.waitForTimeout(120);
  ok('Synthesize Save to .md File sends saveMarkdown message', (await outs(page, 'saveMarkdown')).some(m => m.content.includes('# Synthesized Spec')));

  await page.click('#more-menu-btn');
  await page.click('#clear-btn');
  await page.click('[data-clear-confirm="1"]');
  await page.waitForTimeout(80);
  ok('Clear canvas inside Canvas Menu empties all cards after confirmation', await page.evaluate(() => window.__SC__.getDoc().cards.length === 0));

  // Add two notes + check source chip
  const src1 = { type: 'file', uri: 'file:///ws/spec.md', range: { startLine: 1, endLine: 2 }, title: 'spec.md:2-3' };
  const src2 = { type: 'file', uri: 'file:///ws/spec.md', range: { startLine: 8, endLine: 9 }, title: 'spec.md:9-10' };
  await sendHost(page, { type: 'addNote', text: 'Cities grow faster than infrastructure.', src: src1 });
  await sendHost(page, { type: 'addNote', text: 'Remote work cuts commuting and emissions.', src: src2 });
  await page.waitForTimeout(300);
  ok('addNote creates 2 abstracted v2 cards', await page.evaluate(() => window.__SC__.getDoc().cards.length === 2));

  // Suggest merges renders clean popover card + curved connector
  await page.evaluate(() => window.__SC__.organize('suggest'));
  await page.waitForTimeout(200);
  ok(
    'suggest merge renders clean popover card and curved connector',
    await page.evaluate(() =>
      Boolean(document.querySelector('.sug .sug-reason')) &&
      Boolean(document.querySelector('#lk path.edge-sug'))
    )
  );
  await page.click('.sug .dismiss');

  // Arrange Mode: preview layout -> Cancel emits ZERO edit messages -> Apply commits layout!
  await page.waitForTimeout(450); // let initial notes persist first
  const editsBeforeArrange = (await outs(page, 'edit')).length;
  const origPos0 = await page.evaluate(() => ({
    x: window.__SC__.getDoc().cards[0].x,
    y: window.__SC__.getDoc().cards[0].y,
  }));
  await page.click('[data-mode="arrange"]');
  ok('Arrange Mode opens floating ArrangeBar', await page.evaluate(() => Boolean(document.getElementById('arrange-bar'))));
  await page.click('[data-arr="themes"]');
  await page.waitForTimeout(250);
  await page.click('[data-arr="cancel"]');
  await page.waitForTimeout(450);
  const editsAfterCancel = (await outs(page, 'edit')).length;
  const posAfterCancel = await page.evaluate(() => ({
    x: window.__SC__.getDoc().cards[0].x,
    y: window.__SC__.getDoc().cards[0].y,
  }));
  ok(
    'Arrange Mode Cancel restores positions with zero .semcanvas diff',
    editsAfterCancel === editsBeforeArrange && posAfterCancel.x === origPos0.x && posAfterCancel.y === origPos0.y
  );

  // Arrange Mode Apply commits layout + history entry
  await page.click('[data-mode="arrange"]');
  await page.click('[data-arr="themes"]');
  await page.waitForTimeout(250);
  await page.click('[data-arr="apply"]');
  await page.waitForTimeout(100);
  ok(
    'Arrange Mode Apply commits groups and layout history',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return window.__SC__.getMode() === 'edit' && d.groups.length === 2 && d.history.some(h => h.op === 'layout');
    })
  );
  await page.evaluate(() => window.__SC__.organize('undo'));
  await page.waitForTimeout(80);

  // Multi-card Selection + Pure Optical Filter Lenses (zero cards spawned!)
  await page.evaluate(() => {
    const ids = window.__SC__.getDoc().cards.map(c => c.id);
    window.__SC__.selectCards(ids);
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
  });
  await page.waitForTimeout(80);
  ok('SelectionBar appears for 2+ selected cards', await page.evaluate(() => Boolean(document.getElementById('sel-bar'))));
  await page.click('[data-sel="lens"]');
  ok(
    'LensPicker shows Core 4 lenses first with + More toggle hiding extended lenses',
    await page.evaluate(() => {
      const picker = document.querySelector('.sel-lens-popover [data-lens-picker="1"]');
      const hasCore = Boolean(picker?.querySelector('[data-preset="curious-9yo"]'));
      const hasExtendedBeforeMore = Boolean(picker?.querySelector('[data-preset="seasoned-practitioner"]'));
      const hasMoreBtn = Boolean(picker?.querySelector('[data-lens-more="1"]'));
      return hasCore && !hasExtendedBeforeMore && hasMoreBtn;
    })
  );
  await page.click('.sel-lens-popover [data-lens-more="1"]');
  await page.click('.sel-lens-popover [data-preset="seasoned-practitioner"]');
  await page.waitForTimeout(250);
  ok(
    'multi-card lens applies in-place to every selected card with zero cards spawned',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return (
        d.cards.length === 2 &&
        d.cards.every(c => c.lenses && c.lenses.length === 1 && c.lenses[0].presetId === 'seasoned-practitioner') &&
        document.querySelectorAll('[data-lens-carousel="1"]').length === 2
      );
    })
  );

  // Selectable lens text + one-click Copy + Comfortable Reader modal + Right-edge resize
  ok(
    'lens summary & prose are user-selectable text',
    await page.evaluate(() => {
      const syn = document.querySelector('.card .syn');
      return getComputedStyle(syn).userSelect === 'text';
    })
  );
  await page.click('.card [data-lens-copy="1"]');
  ok('Lens Copy button copies lens text to clipboard', (await outs(page, 'copyText')).some(m => m.text.includes('Operational Risk View')));

  await page.click('.card [data-a="read"]');
  await page.waitForTimeout(60);
  ok('Comfortable Reader modal opens with 18px default, font-size stepper, lens tabs, and copy button', await page.evaluate(() =>
    Boolean(document.getElementById('reader-sheet')) &&
    document.querySelectorAll('.reader-tabs button').length === 2 &&
    document.querySelector('.reader-fs-val')?.textContent === '18px'
  ));
  await page.click('[data-reader-fs-inc="1"]');
  ok('Reader A+ increases font size to 20px', await page.evaluate(() => document.querySelector('.reader-fs-val')?.textContent === '20px'));
  await page.click('[data-reader-close="1"]');
  await page.waitForTimeout(40);

  // Test LensPicker strictly stays inside card boundaries (zero overflow!)
  await page.click('.card [data-a="lens"]');
  await page.waitForTimeout(50);
  ok(
    'in-card LensPicker + Apply button fit strictly inside card border (zero overflow)',
    await page.evaluate(() => {
      const cardEl = document.querySelector('.card');
      const cardRect = cardEl.getBoundingClientRect();
      const applyRect = cardEl.querySelector('[data-lens-go="1"]').getBoundingClientRect();
      return applyRect.right <= cardRect.right + 1;
    })
  );
  await page.click('.card [data-a="lens"]');

  // Test card edge drag resize updates card.width
  const widthBefore = await page.evaluate(() => window.__SC__.getDoc().cards[0].width || 250);
  const handleRect = await page.evaluate(() => document.querySelector('.card [data-resize-handle="1"]').getBoundingClientRect());
  await page.mouse.move(handleRect.x + handleRect.width / 2, handleRect.y + handleRect.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleRect.x + 80, handleRect.y + handleRect.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(60);
  const widthAfter = await page.evaluate(() => window.__SC__.getDoc().cards[0].width || 250);
  ok('dragging right edge resizes card width', widthAfter > widthBefore + 40);

  // Flip carousel to Original and back, then Pull out one lens slide as standalone card
  await page.click('.card [data-lens-prev="1"]');
  ok('lens carousel flips back to Original', await page.evaluate(() => document.querySelector('.lens-name')?.textContent === 'Original'));
  await page.click('.card [data-lens-next="1"]');
  await page.click('.card [data-lens-detach="1"]');
  await page.waitForTimeout(100);
  ok(
    'Pull out detaches lens slide into linked card with curved Bézier edge',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return d.cards.length === 3 && d.cards.some(c => c.kind === 'lens') && Boolean(document.querySelector('#lk path.edge-curve'));
    })
  );

  // Dismiss all button removes newly spawned lens card effortlessly
  ok('Dismiss all banner appears after spawning', await page.evaluate(() => Boolean(document.getElementById('dismiss-banner'))));
  await page.click('[data-dismiss-all="1"]');
  await page.waitForTimeout(80);
  ok('Dismiss all removes newly spawned cards', await page.evaluate(() => window.__SC__.getDoc().cards.length === 2));

  // Unfold Preview-and-Pick Drawer (unchecked by default!) + Structured Sibling Column + Collapsible Branch persistence
  await page.evaluate(() => {
    window.__SC__.selectCards([]);
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
  });
  await page.waitForTimeout(60);
  await page.click('.card [data-a="unfold"]');
  ok('Unfold opens distinct inset submenu container with Concepts label', await page.evaluate(() =>
    Boolean(document.querySelector('.card .submenu[data-submenu="unfold"]')) &&
    /Concepts/.test(document.querySelector('.card [data-a="l:terms"]')?.textContent || '')
  ));
  await page.click('.card [data-a="l:logic"]');
  await page.waitForTimeout(220);
  ok(
    'Unfold opens unchecked-by-default Preview-and-Pick drawer without dumping cards',
    await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.preview-drawer input[type="checkbox"]')];
      const placeBtn = document.querySelector('.preview-drawer [data-p="place"]');
      return (
        window.__SC__.getDoc().cards.length === 2 &&
        boxes.length === 3 &&
        boxes.every(b => !b.checked) &&
        Boolean(placeBtn?.disabled)
      );
    })
  );

  // Check 2 of 3 items and place them -> aligned vertical sibling column + sibling tray + curved edges
  await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.preview-drawer input[type="checkbox"]')];
    boxes[0].click();
    boxes[1].click();
  });
  await page.click('.preview-drawer [data-p="place"]');
  await page.waitForTimeout(120);
  ok(
    'placed unfold items form aligned sibling column with tray & Bézier curves',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      const kids = d.cards.filter(c => c.kind === 'unfold');
      return (
        kids.length === 2 &&
        kids[0].x === kids[1].x &&
        kids[1].y > kids[0].y &&
        Boolean(document.querySelector('#lk rect.sib-tray')) &&
        document.querySelectorAll('#lk path.edge-curve').length === 2
      );
    })
  );

  // Cut link directly via SVG edge hit-path, and test Unlink chip on the remaining linked card
  const edgesBeforeCut = await page.evaluate(() => window.__SC__.getDoc().edges.length);
  await page.evaluate(() => document.querySelector('#lk path.edge-hit')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await page.waitForTimeout(60);
  ok('clicking curved edge cuts the link', (await page.evaluate(() => window.__SC__.getDoc().edges.length)) === edgesBeforeCut - 1);

  // Stress-Test (inside More / Unfold menu) uses Preview-and-Pick drawer, stays inside card border, hides Back, and shows explicit close button
  await page.click('.card [data-a="more"]');
  await page.waitForTimeout(40);
  await page.click('.card [data-a="stress"]');
  await page.waitForTimeout(200);
  ok(
    'Stress-Test PreviewDrawer fits strictly inside card border, hides Back, and has header close button',
    await page.evaluate(() => {
      const cardEl = document.querySelector('.card');
      const cardRect = cardEl.getBoundingClientRect();
      const drawer = cardEl.querySelector('.preview-drawer');
      const itemRect = drawer.querySelector('.preview-item').getBoundingClientRect();
      const hasClose = Boolean(drawer.querySelector('[data-p="close"]'));
      const backVisible = Boolean(cardEl.querySelector('[data-a="back"]'));
      return itemRect.right <= cardRect.right + 1 && hasClose && !backVisible;
    })
  );
  await page.click('.preview-drawer [data-p="close"]');
  await page.waitForTimeout(60);
  ok(
    'after closing Stress-Test drawer, Back shows specific contextual label (Undo unfold)',
    await page.evaluate(() => /Undo unfold/.test(document.querySelector('.card [data-a="back"]')?.textContent || ''))
  );

  // Collapsible child branch: fold -> persists in .semcanvas -> reload stays folded -> expand
  await page.click('.card [data-branch-toggle="1"]');
  await page.waitForTimeout(450);
  const savedAfterCollapse = (await outs(page, 'edit')).slice(-1)[0]?.text || '';
  ok(
    'collapsing child branch hides children and persists branchCollapsed in .semcanvas',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      const parent = d.cards.find(c => c.branchCollapsed);
      const hiddenKids = document.querySelectorAll('.card.gh').length;
      return Boolean(parent) && hiddenKids === 1;
    }) && JSON.parse(savedAfterCollapse).cards.some(c => c.branchCollapsed === true)
  );

  // Keyboard shortcut N creates a new note, Esc clears selection
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  const countBeforeN = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  await page.keyboard.press('n');
  await page.waitForTimeout(80);
  ok('shortcut N creates a new note', (await page.evaluate(() => window.__SC__.getDoc().cards.length)) === countBeforeN + 1);
  await page.close();

  // Reload persisted file -> branch stays collapsed & zero echo edits
  ({ page, errs } = await openPage(browser));
  await sendHost(page, { type: 'config', config: defaultConfig });
  await sendHost(page, { type: 'load', text: savedAfterCollapse });
  await page.waitForTimeout(500);
  ok('reload preserves collapsed child branch state with zero echo', (await outs(page, 'edit')).length === 0 && (await page.evaluate(() => document.querySelectorAll('.card.gh').length === 1)));
  await page.close();

  // Optical Import Sheet: Distill Concepts (4-7 cards, zero spiderweb lines!) + Outline Sections
  ({ page, errs } = await openPage(browser));
  await sendHost(page, { type: 'config', config: defaultConfig });
  await sendHost(page, { type: 'load', text: emptyV2 });
  const longArticle =
    '# Urban Systems\n\n' +
    Array.from({ length: 8 }, (_, i) => `## Section ${i + 1}\n` + 'Urban planning prose sentence here. '.repeat(12)).join('\n\n');
  await sendHost(page, {
    type: 'importText',
    text: longArticle,
    name: 'urban',
    src: { type: 'url', uri: 'https://example.com/urban', title: 'example.com' },
  });
  await page.waitForTimeout(100);
  ok('importText opens Optical Import Sheet instead of dumping raw chunks', await page.evaluate(() => Boolean(document.getElementById('import-sheet'))));
  await page.click('[data-imp-confirm="1"]'); // defaults to Distill Concepts for >= 4 sections
  await page.waitForTimeout(250);
  ok(
    'Distill Concepts imports 4 titled concept cards in one group with ZERO spiderweb edges',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return (
        d.cards.length === 4 &&
        d.groups.length === 1 &&
        d.edges.length === 0 &&
        d.cards[0].title === 'Capacity Lag'
      );
    })
  );

  // Phase 3: Semantic Spotlight (/), Custom Axes, Contradiction Scan, Bridge, and Distill Group -> Card
  await page.keyboard.press('/');
  await page.waitForTimeout(60);
  ok('pressing / opens Semantic Spotlight bar', await page.evaluate(() => Boolean(document.getElementById('spotlight-bar'))));
  await page.fill('#spotlight-input', 'Capacity');
  await page.waitForTimeout(60);
  ok(
    'Spotlight instant local filter highlights matching card and dims others',
    await page.evaluate(() =>
      document.querySelectorAll('.card.spotlight-hit').length === 1 &&
      document.querySelectorAll('.card.dimmed').length >= 2
    )
  );
  await page.click('[data-spot="semantic"]');
  await page.waitForTimeout(200);
  ok(
    'Spotlight Semantic search displays LLM rationale badge',
    await page.evaluate(() => Boolean(document.querySelector('.spotlight-reason')))
  );
  await page.click('[data-spot="close"]');
  await page.waitForTimeout(60);
  ok('closing Spotlight clears dimming', await page.evaluate(() => document.querySelectorAll('.card.dimmed').length === 0));

  // Bridge (Missing Link) between 2 selected cards
  await page.evaluate(() => {
    const ids = window.__SC__.getDoc().cards.slice(0, 2).map(c => c.id);
    window.__SC__.selectCards(ids);
  });
  await page.waitForTimeout(60);
  await page.click('[data-sel="bridge"]');
  await page.waitForTimeout(220);
  ok(
    'Bridge creates a kind:bridge card linked to both cards with 2 dashed edges',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      const b = d.cards.find(c => c.kind === 'bridge');
      return (
        Boolean(b) &&
        b.bridgeMeta?.relation === 'hidden prerequisite' &&
        d.edges.filter(e => e.kind === 'bridge').length === 2
      );
    })
  );

  // Contradiction Scan -> Resolve pill opens MergeSheet pre-filled for Resolve
  await page.evaluate(() => window.__SC__.contradictionScan());
  await page.waitForTimeout(220);
  ok(
    'Contradiction Scan renders warning popover and conflict curve',
    await page.evaluate(() =>
      Boolean(document.querySelector('.sug.contradiction')) &&
      Boolean(document.querySelector('#lk path.edge-conflict'))
    )
  );
  await page.click('.sug.contradiction [data-sug-action="1"]');
  await page.waitForTimeout(60);
  ok(
    'clicking Resolve on contradiction opens MergeSheet pre-highlighted for Resolve with zero right overflow',
    await page.evaluate(() => {
      const sheet = document.getElementById('intent');
      const resolveBtn = sheet?.querySelector('[data-i="resolve"]');
      const sr = sheet.getBoundingClientRect();
      const rr = resolveBtn.getBoundingClientRect();
      return (
        Boolean(resolveBtn?.classList.contains('preferred')) &&
        (document.getElementById('steer')?.value || '').includes('capacity') &&
        rr.right <= sr.right + 1
      );
    })
  );
  await page.click('#itx');

  // Verify Bézier edge port aligns cleanly with card box at Abstract zoom (no floating dots)
  await page.evaluate(() => {
    window.__SC__.setView({ S: 0.6, PX: 120, PY: 120 });
  });
  await page.waitForTimeout(100);
  ok(
    'at Abstract zoom, Bézier edge ports snap flush to actual rendered card bounds',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      const edge = d.edges.find(e => e.kind === 'bridge');
      if (!edge) return false;
      const fromEl = document.querySelector(`.card[data-id="${edge.from}"]`);
      const fromCard = d.cards.find(c => c.id === edge.from);
      const port = document.querySelector('#lk circle.edge-port, #lk circle.edge-port-active');
      if (!fromEl || !fromCard || !port) return false;
      const cy = Number(port.getAttribute('cy'));
      const renderedTop = fromEl.offsetTop;
      return cy >= renderedTop - 2 && cy <= renderedTop + fromEl.offsetHeight + 2;
    })
  );

  // Discover & Tidy (#org) routes spatial layouts cleanly into Arrange Mode -> Custom Axis
  await page.click('#org');
  await page.waitForTimeout(50);
  ok(
    'Discover & Tidy menu routes layouts into Arrange Mode instead of duplicating layout buttons',
    await page.evaluate(() => {
      const hasEnterArrange = Boolean(document.querySelector('#orgm [data-o="enter-arrange"]'));
      const hasDupQuad = Boolean(document.querySelector('#orgm [data-o="quadrant"]'));
      return hasEnterArrange && !hasDupQuad;
    })
  );
  await page.click('#orgm [data-o="enter-arrange"]');
  await page.waitForTimeout(60);
  await page.click('#arrange-bar [data-arr="custom-axis"]');
  await page.waitForTimeout(60);
  ok('CustomAxisSheet opens', await page.evaluate(() => Boolean(document.getElementById('custom-axis-sheet'))));
  await page.click('[data-axis-preset="Effort:Impact"]');
  await page.waitForTimeout(250);
  ok(
    'Custom Axis arranges cards along Effort <-> Impact axis',
    await page.evaluate(() => {
      const texts = [...document.querySelectorAll('#lk text.ax')].map(el => el.textContent);
      return texts.includes('Effort') && texts.includes('Impact');
    })
  );
  await page.click('[data-arr="apply"]');
  await page.waitForTimeout(80);

  // Group cards via Arrange -> Apply, then test Distill Group -> Card and Expand group (Back)
  await page.click('[data-mode="arrange"]');
  await page.click('[data-arr="themes"]');
  await page.waitForTimeout(200);
  await page.click('[data-arr="apply"]');
  await page.waitForTimeout(80);
  const groupIdToDistill = await page.evaluate(() => window.__SC__.getDoc().groups.find(g => g.cardIds.length >= 2)?.id);
  ok(
    'Distill -> Card pill renders on a single horizontal line (no oval wrapping)',
    await page.evaluate((gid) => {
      const btn = document.querySelector(`[data-distill-group="${gid}"]`);
      if (!btn) return false;
      const r = btn.getBoundingClientRect();
      return r.width > r.height * 2;
    }, groupIdToDistill)
  );
  const cardsBeforeDistill = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  await page.evaluate(gid => window.__SC__.distillGroup(gid), groupIdToDistill);
  await page.waitForTimeout(240);
  ok(
    'Distill Group replaces group & member cards with 1 distilled card with attribution',
    await page.evaluate((before) => {
      const d = window.__SC__.getDoc();
      const dist = d.cards.find(c => c.kind === 'distilled');
      return (
        Boolean(dist) &&
        d.cards.length < before &&
        dist.title === 'Unified Urban Strategy' &&
        (dist.distillMeta?.attributions?.length || 0) > 0
      );
    }, cardsBeforeDistill)
  );
  // Undo distill (Expand group) restores the group & member cards cleanly!
  const distilledId = await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards.find(x => x.kind === 'distilled');
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
    return c.id;
  });
  await page.waitForTimeout(60);
  await page.click(`.card[data-id="${distilledId}"] [data-a="back"]`);
  await page.waitForTimeout(80);
  ok(
    'Expand group (Back) restores original group & member cards',
    await page.evaluate((before) => window.__SC__.getDoc().cards.length === before, cardsBeforeDistill)
  );

  const groupedCountBefore = await page.evaluate(() => window.__SC__.getDoc().cards.filter(c => c.groupId).length);
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards.find(x => x.groupId);
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
  });
  await page.waitForTimeout(60);
  await page.click('.card [data-remove-group="1"]');
  await page.waitForTimeout(60);
  ok(
    'clicking × on group chip removes card from group',
    (await page.evaluate(() => window.__SC__.getDoc().cards.filter(c => c.groupId).length)) === groupedCountBefore - 1
  );

  // Merge flow still works end-to-end
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 0.75, PX: 40 - c.x * 0.75, PY: 80 - c.y * 0.75 });
  });
  await page.waitForTimeout(60);
  await dragCards(page, 0, 1);
  ok('drag-to-merge still opens merge sheet', await page.evaluate(() => Boolean(document.getElementById('intent'))));
  await page.click('#intent [data-i="compare"]');
  await page.waitForTimeout(220);
  ok('merge produces merged card with sentence provenance', await page.evaluate(() => window.__SC__.getDoc().cards.some(c => c.kind === 'merged')));

  // Clean note (flatten) converts merged card into standalone kind:note with 1 part and zero history/Originals
  const mergedCardId = await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards.find(x => x.kind === 'merged');
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
    return c.id;
  });
  await page.waitForTimeout(60);
  await page.click(`.card[data-id="${mergedCardId}"] [data-a="more"]`);
  await page.waitForTimeout(40);
  await page.click(`.card[data-id="${mergedCardId}"] [data-a="flatten"]`);
  await page.waitForTimeout(80);
  ok(
    'Clean note flattens merged card into standalone 1-part note without history',
    await page.evaluate((id) => {
      const d = window.__SC__.getDoc();
      const c = d.cards.find(x => x.id === id);
      const hasBack = Boolean(document.querySelector(`.card[data-id="${id}"] [data-a="back"]`));
      return c?.kind === 'note' && c.parts.length === 1 && !c.mergeMeta && !hasBack;
    }, mergedCardId)
  );

  // ---------------- Phase 4: 2D Quadrants, Semantic Color Accents & Zero-Diff Cancel ----------------
  await page.waitForTimeout(420); // flush prior debounced edits before measuring Arrange Cancel diff
  const editsBeforeQuadrant = await page.evaluate(() => window.__out.filter(m => m.type === 'edit').length);
  const posBeforeQuadrant = await page.evaluate(() =>
    window.__SC__.getDoc().cards.map(c => ({ id: c.id, x: c.x, y: c.y, attr: c.attributes || null }))
  );

  await page.click('.mode-switch [data-mode="arrange"]');
  await page.waitForTimeout(60);
  await page.click('#arrange-bar [data-arr="quadrant"]');
  await page.waitForTimeout(60);
  ok('2D Quadrant sheet opens in Arrange Mode', await page.evaluate(() => Boolean(document.getElementById('quadrant-sheet'))));
  await page.click('#quadrant-sheet [data-quad-preset="Effort × Impact"]');
  await page.waitForTimeout(220);
  ok(
    '2D Quadrant renders crosshair frame and axis labels',
    await page.evaluate(() => {
      const quad = document.querySelector('[data-quadrant-visual="1"]');
      const xLow = document.querySelector('[data-quad-label="xLow"]')?.textContent;
      const yHigh = document.querySelector('[data-quad-label="yHigh"]')?.textContent;
      return Boolean(quad) && xLow === 'Low Effort' && yHigh === 'High Impact';
    })
  );

  // Overlay semantic Color Accents in Arrange Mode
  await page.click('#arrange-bar [data-arr="accent-menu"]');
  await page.waitForTimeout(50);
  await page.click('#accent-popover [data-accent-preset="Risk level"]');
  await page.waitForTimeout(200);
  ok(
    'Color Accent overlays theme-aware data-accent and role tags on cards',
    await page.evaluate(() => {
      const accented = document.querySelectorAll('.card[data-accent]').length;
      const tagged = window.__SC__.getDoc().cards.filter(c => c.attributes?.accent && c.attributes?.role).length;
      return accented >= 2 && tagged >= 2;
    })
  );

  // Cancel reverts BOTH 2D quadrant positions AND color accents with ZERO edit messages!
  await page.click('#arrange-bar [data-arr="cancel"]');
  await page.waitForTimeout(450);
  const editsAfterQuadCancel = await page.evaluate(() => window.__out.filter(m => m.type === 'edit').length);
  const restoredAfterQuadCancel = await page.evaluate((before) => {
    const cur = window.__SC__.getDoc().cards;
    const noQuadVisual = !document.querySelector('[data-quadrant-visual="1"]');
    return (
      noQuadVisual &&
      before.every(b => {
        const c = cur.find(x => x.id === b.id);
        return c && c.x === b.x && c.y === b.y && JSON.stringify(c.attributes || null) === JSON.stringify(b.attr);
      })
    );
  }, posBeforeQuadrant);
  ok('Arrange Cancel reverts 2D quadrant + color accents cleanly', restoredAfterQuadCancel);
  ok('Arrange Cancel emits ZERO .semcanvas edits (zero git diff)', editsAfterQuadCancel === editsBeforeQuadrant);

  // Apply 2D Quadrant + Color Accents, then verify Undo arrangement restores both!
  await page.click('.mode-switch [data-mode="arrange"]');
  await page.waitForTimeout(50);
  await page.click('#arrange-bar [data-arr="quadrant"]');
  await page.waitForTimeout(50);
  await page.click('#quadrant-sheet [data-quad-preset="Effort × Impact"]');
  await page.waitForTimeout(160);
  await page.click('#arrange-bar [data-arr="accent-menu"]');
  await page.waitForTimeout(50);
  await page.click('#accent-popover [data-accent-preset="Risk level"]');
  await page.waitForTimeout(160);
  await page.click('#arrange-bar [data-arr="apply"]');
  await page.waitForTimeout(450);
  ok(
    'Apply Layout commits 2D quadrant + color accents to .semcanvas and history',
    await page.evaluate((prevEdits) => {
      const d = window.__SC__.getDoc();
      const edits = window.__out.filter(m => m.type === 'edit').length;
      const lastLayout = [...d.history].reverse().find(h => h.op === 'layout');
      return (
        edits > prevEdits &&
        d.cards.some(c => Boolean(c.attributes?.accent)) &&
        Boolean(lastLayout?.snapshot?.previousAttributes)
      );
    }, editsBeforeQuadrant)
  );

  // Undo arrangement restores prior positions and clears newly applied attributes
  await page.click('#org');
  await page.waitForTimeout(50);
  await page.click('#orgm [data-o="undo"]');
  await page.waitForTimeout(120);
  ok(
    'Undo arrangement reverts both quadrant positions and semantic color accents',
    await page.evaluate((before) => {
      const cur = window.__SC__.getDoc().cards;
      return before.every(b => {
        const c = cur.find(x => x.id === b.id);
        return c && c.x === b.x && c.y === b.y && JSON.stringify(c.attributes || null) === JSON.stringify(b.attr);
      });
    }, posBeforeQuadrant)
  );

  // ---------------- Inline Title Editing (Abstract & Summary Zoom), Manual Grouping & Group Drag ----------------
  const titleCardId = await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 0.6, PX: 120 - c.x * 0.6, PY: 140 - c.y * 0.6 });
    return c.id;
  });
  await page.waitForTimeout(80);
  await page.dblclick(`.card[data-id="${titleCardId}"] .lab`);
  await page.waitForTimeout(50);
  ok(
    'double-clicking Abstract-zoom card title opens inline title editor',
    await page.evaluate(id => Boolean(document.querySelector(`.card[data-id="${id}"] input[data-t="1"]`)), titleCardId)
  );
  await page.fill(`.card[data-id="${titleCardId}"] input[data-t="1"]`, 'Edited Abstract Title');
  await page.click(`.card[data-id="${titleCardId}"] [data-edit-done="title"]`);
  await page.waitForTimeout(60);
  ok(
    'editing title at Abstract zoom updates card.title and pins card.heading',
    await page.evaluate(id => {
      const c = window.__SC__.getDoc().cards.find(x => x.id === id);
      return c?.title === 'Edited Abstract Title' && c?.heading === 'Edited Abstract Title';
    }, titleCardId)
  );

  // Double-click title at Summary zoom
  await page.evaluate(id => {
    const c = window.__SC__.getDoc().cards.find(x => x.id === id);
    window.__SC__.setView({ S: 1.0, PX: 120 - c.x, PY: 140 - c.y });
  }, titleCardId);
  await page.waitForTimeout(60);
  await page.dblclick(`.card[data-id="${titleCardId}"] .ttl`);
  await page.waitForTimeout(40);
  await page.fill(`.card[data-id="${titleCardId}"] input[data-t="1"]`, 'Renamed Card Header');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok(
    'double-clicking card header title at Summary zoom commits new title on Enter',
    await page.evaluate(id => window.__SC__.getDoc().cards.find(x => x.id === id)?.title === 'Renamed Card Header', titleCardId)
  );

  // Manual grouping via drag-onto-card -> MergeSheet Group option
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 0.75, PX: 60 - c.x * 0.75, PY: 100 - c.y * 0.75 });
  });
  await page.waitForTimeout(60);
  await dragCards(page, 0, 1);
  await page.waitForTimeout(60);
  ok(
    'MergeSheet includes Group button with zero horizontal overflow',
    await page.evaluate(() => {
      const sheet = document.getElementById('intent');
      const grpBtn = sheet?.querySelector('[data-i="group"]');
      if (!sheet || !grpBtn) return false;
      return sheet.scrollWidth <= sheet.clientWidth + 2;
    })
  );
  await page.fill('#steer', 'Manual Cluster');
  await page.click('#intent [data-i="group"]');
  await page.waitForTimeout(100);
  const manualGroup = await page.evaluate(() => {
    const g = window.__SC__.getDoc().groups.find(x => x.label === 'Manual Cluster');
    return g ? { id: g.id, cardIds: g.cardIds } : null;
  });
  ok('picking Group in MergeSheet creates a named group with both cards', Boolean(manualGroup && manualGroup.cardIds.length >= 2));

  // Verify crisp SVG arrow icon inside Distill -> Card pill on expanded group
  ok(
    'Distill -> Card pill uses crisp inline SVG icons on a single centered line',
    await page.evaluate(gid => {
      const btn = document.querySelector(`.group-distill-btn[data-distill-group="${gid}"]`);
      if (!btn) return false;
      const svgs = btn.querySelectorAll('svg').length;
      const r = btn.getBoundingClientRect();
      return svgs === 2 && r.width > r.height * 2 && r.height < 48;
    }, manualGroup?.id)
  );

  // Drag expanded group handle to move all member cards together
  const beforeGroupMove = await page.evaluate(gid => {
    const d = window.__SC__.getDoc();
    const g = d.groups.find(x => x.id === gid);
    return g.cardIds.map(id => {
      const c = d.cards.find(x => x.id === id);
      return { id, x: c.x, y: c.y };
    });
  }, manualGroup?.id);

  await page.evaluate(gid => {
    const d = window.__SC__.getDoc();
    const g = d.groups.find(x => x.id === gid);
    const first = d.cards.find(c => c.id === g.cardIds[0]);
    window.__SC__.setView({ S: 1.0, PX: 120 - first.x, PY: 140 - first.y });
  }, manualGroup?.id);
  await page.waitForTimeout(60);
  const handleBox = await page.locator(`.group-drag-handle[data-group-drag="${manualGroup?.id}"]`).boundingBox();
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + handleBox.width / 2 + 120, handleBox.y + handleBox.height / 2 + 80, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(80);
  ok(
    'dragging expanded group header moves all member cards together',
    await page.evaluate(({ gid, before }) => {
      const d = window.__SC__.getDoc();
      return before.every(b => {
        const c = d.cards.find(x => x.id === b.id);
        return c && c.x >= b.x + 80 && c.y >= b.y + 50;
      });
    }, { gid: manualGroup?.id, before: beforeGroupMove })
  );

  // Double-click expanded group header to rename
  await page.dblclick(`.group-drag-handle[data-group-drag="${manualGroup?.id}"]`);
  await page.waitForTimeout(50);
  await page.fill(`input[data-group-rename="${manualGroup?.id}"]`, 'Renamed Cluster');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok(
    'double-clicking expanded group header renames the group',
    await page.evaluate(gid => window.__SC__.getDoc().groups.find(g => g.id === gid)?.label === 'Renamed Cluster', manualGroup?.id)
  );

  // ---------------- Phase 5: Large-Canvas Smoke Test (60 cards) ----------------
  await page.evaluate(() => {
    const bigCards = Array.from({ length: 60 }, (_, i) => ({
      id: `c_perf_${i}`,
      kind: 'note',
      x: (i % 10) * 290,
      y: Math.floor(i / 10) * 220,
      width: 250,
      groupId: null,
      title: `Concept ${i + 1}`,
      summary: `Summary for concept ${i + 1} on a dense spatial canvas.`,
      summaryPinned: false,
      status: 'ready',
      parts: [{ id: `p_perf_${i}`, text: `Detailed body prose for concept ${i + 1}.` }],
      source: null,
      svg: null,
      attributes: i % 3 === 0 ? { accent: 'teal', role: 'Validated' } : undefined,
    }));
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'load',
          text: JSON.stringify({
            schemaVersion: 2,
            canvasId: 'cv_perf',
            cards: bigCards,
            groups: [],
            edges: [],
            history: [],
          }),
        },
      })
    );
  });
  await page.waitForTimeout(160);
  const perfRes = await page.evaluate(() => {
    window.__SC__.setView({ S: 0.45, PX: 40, PY: 60 });
    window.__SC__.setView({ S: 0.85, PX: -120, PY: -80 });
    return {
      total: window.__SC__.getDoc().cards.length,
      mounted: document.querySelectorAll('.card').length,
    };
  });
  ok(
    'large 60-card canvas culls off-screen DOM cards while preserving full model',
    perfRes.total === 60 && perfRes.mounted > 0 && perfRes.mounted < 60,
    JSON.stringify(perfRes)
  );

  // ---------------- Interactive Help/Shortcuts Popover, Rotating Tips & Starter Demos ----------------
  const tipBefore = await page.locator('[data-hint-next="1"]').textContent();
  await page.click('[data-hint-next="1"]');
  await page.waitForTimeout(40);
  const tipAfter = await page.locator('[data-hint-next="1"]').textContent();
  ok('top-bar tip pill cycles to next tip on click', Boolean(tipBefore && tipAfter && tipBefore !== tipAfter));

  await page.click('#help-btn');
  await page.waitForTimeout(50);
  ok(
    'Help (?) button opens Shortcuts & Tips popover with Shift+Drag and Show demo action',
    await page.evaluate(() => {
      const m = document.getElementById('helpm');
      return Boolean(m) && m.textContent.includes('Shift + Drag') && Boolean(m.querySelector('[data-help-demo="1"]'));
    })
  );

  // Open Demo picker from Help popover and verify all 3 starter demos (tasks, architecture, campaign)
  await page.click('[data-help-demo="1"]');
  await page.waitForTimeout(50);
  ok(
    'Demo sheet lists all 3 starter scenarios (Tasks & 2D Grid, System Architecture, Product Campaign)',
    await page.evaluate(() => {
      const s = document.getElementById('demo-sheet');
      return (
        Boolean(s?.querySelector('[data-load-demo="tasks"]')) &&
        Boolean(s?.querySelector('[data-load-demo="architecture"]')) &&
        Boolean(s?.querySelector('[data-load-demo="campaign"]'))
      );
    })
  );
  await page.click('[data-load-demo="tasks"]');
  await page.waitForTimeout(100);
  ok(
    'loading Tasks demo populates 9 wide stacked bakery task cards with dependency edges, lenses, and Effort x Impact Saved View',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return (
        d.cards.length === 9 &&
        d.groups.length === 2 &&
        d.edges.length >= 3 &&
        d.cards.every(c => Boolean(c.attributes?.accent) && (c.width || 0) >= 500) &&
        Boolean(d.views?.some(v => v.kind === 'quadrant' && v.name.includes('Effort')))
      );
    })
  );

  // Switching to the Effort x Impact 2D Quadrant hides tangled group boxes / Distill pills & keeps all 9 cards visible when zoomed out
  await page.click('[data-view-select="view-demo-effort-impact"]');
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__SC__.setView({ S: 0.42, PX: 40, PY: 60 }));
  await page.waitForTimeout(80);
  ok(
    '2D Quadrant view hides tangled group boxes and floating Distill pills while keeping all 9 cards visible when zoomed out',
    await page.evaluate(() => ({
      hasQuadrant: Boolean(document.querySelector('[data-quadrant-visual="1"]')),
      groupBoxes: document.querySelectorAll('#lk rect.gb').length,
      distillBtns: document.querySelectorAll('.group-distill-btn').length,
      visibleCards: document.querySelectorAll('.card').length,
    })).then(r => r.hasQuadrant && r.groupBoxes === 0 && r.distillBtns === 0 && r.visibleCards === 9)
  );
  await page.click('[data-view-select="view-default"]');
  await page.waitForTimeout(80);

  // Also verify Product Launch & Marketing Funnel demo (3 groups, 7 cards, 5 lenses, Reach x Confidence)
  await page.click('#help-btn');
  await page.waitForTimeout(40);
  await page.click('[data-help-demo="1"]');
  await page.waitForTimeout(40);
  await page.click('[data-load-demo="campaign"]');
  await page.waitForTimeout(100);
  ok(
    'loading Product Launch Funnel demo populates 7 cards across 3 groups, proof bridge, 5 lenses, and Reach x Confidence view',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      const totalLenses = d.cards.reduce((sum, c) => sum + (c.lenses?.length || 0), 0);
      return (
        d.cards.length === 7 &&
        d.groups.length === 3 &&
        d.cards.some(c => c.kind === 'bridge') &&
        totalLenses >= 5 &&
        Boolean(d.views?.some(v => v.kind === 'quadrant' && v.name.includes('Reach')))
      );
    })
  );

  // Clear canvas to verify upgraded empty-state hero & Show demo button on empty canvas
  await page.click('#more-menu-btn');
  await page.waitForTimeout(40);
  await page.click('#clear-btn');
  await page.waitForTimeout(50);
  await page.click('[data-clear-confirm="1"]');
  await page.waitForTimeout(80);
  ok(
    'empty canvas shows 3 use-case highlights, normal dash in intro, and Show demo button (#e3)',
    await page.evaluate(() => {
      const empty = document.getElementById('empty');
      const lead = empty?.querySelector('.empty-lead')?.textContent || '';
      return (
        Boolean(empty) &&
        lead.includes(' - ') &&
        !lead.includes('—') &&
        empty.querySelectorAll('.empty-use').length === 3 &&
        Boolean(document.getElementById('e3'))
      );
    })
  );
  await page.click('#e3');
  await page.waitForTimeout(50);
  await page.click('[data-load-demo="architecture"]');
  await page.waitForTimeout(100);
  ok(
    'loading Online Store App demo populates 7 cards, unfolded Stress-Test tray, Order Tracking bridge, 6 lenses, goal, and 1D Quick Launch <-> Long-Term Scale axis',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      const totalLenses = d.cards.reduce((sum, c) => sum + (c.lenses?.length || 0), 0);
      return (
        d.cards.length === 7 &&
        d.groups.length === 2 &&
        Boolean(d.goal) &&
        d.cards.some(c => c.kind === 'bridge') &&
        d.cards.filter(c => c.kind === 'unfold').length === 2 &&
        totalLenses >= 6 &&
        Boolean(d.views?.some(v => v.kind === 'axis' && v.name.includes('Quick Launch')))
      );
    })
  );

  // Verify About modal reflects updated spatial thinking canvas copy (no "optical instrument")
  await page.click('#brand-btn');
  await page.waitForTimeout(50);
  ok(
    'About modal describes a spatial thinking canvas for understanding and AI collaboration (without optical instrument wording)',
    await page.evaluate(() => {
      const txt = (document.getElementById('about-sheet')?.textContent || '').toLowerCase();
      return txt.includes('spatial thinking canvas') && !txt.includes('optical instrument');
    })
  );
  await page.click('[data-about-ok="1"]');
  await page.waitForTimeout(40);

  // Canvas Goal popover: saving a new goal does NOT auto-call LLM; explicit Re-abstract passes <canvas_context>
  const llmCountBeforeGoal = await page.evaluate(() => window.__out.filter(m => m.type === 'llm').length);
  await page.click('#goal-btn');
  await page.waitForTimeout(50);
  ok('Goal pill opens Goal & Context popover (#goalm)', await page.evaluate(() => Boolean(document.getElementById('goalm'))));
  await page.fill('[data-goal-input="1"]', 'Evaluate trade-offs for a 20-person remote engineering team');
  await page.click('[data-goal-save="1"]');
  await page.waitForTimeout(80);
  ok(
    'saving Canvas Goal persists doc.goal without auto-rewriting existing cards',
    await page.evaluate((prevLlm) => {
      const d = window.__SC__.getDoc();
      const llmNow = window.__out.filter(m => m.type === 'llm').length;
      return d.goal === 'Evaluate trade-offs for a 20-person remote engineering team' && llmNow === prevLlm;
    }, llmCountBeforeGoal)
  );
  await page.click('#goal-btn');
  await page.waitForTimeout(50);
  await page.click('[data-goal-refresh="1"]');
  await page.waitForTimeout(180);
  ok(
    'Re-abstract unlocked cards sends <canvas_context> containing the active goal and sibling context',
    await page.evaluate((prevLlm) => {
      const llmMsgs = window.__out.filter(m => m.type === 'llm').slice(prevLlm);
      return (
        llmMsgs.length >= 1 &&
        llmMsgs.some(
          m =>
            m.prompt.includes('<canvas_context>') &&
            m.prompt.includes('Evaluate trade-offs for a 20-person remote engineering team')
        )
      );
    }, llmCountBeforeGoal)
  );

  // Continue writing from card + Ask & Debate thread drawer -> Spawn non-overlapping linked card
  const contCardId = await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 1.0, PX: 60 - c.x, PY: 80 - c.y });
    return c.id;
  });
  await page.waitForTimeout(80);
  const textBeforeCont = await page.evaluate(
    id => window.__SC__.getDoc().cards.find(c => c.id === id)?.parts[0]?.text || '',
    contCardId
  );
  await page.click(`.card[data-id="${contCardId}"] [data-a="more"]`);
  await page.waitForTimeout(40);
  await page.click(`.card[data-id="${contCardId}"] [data-a="continue"]`);
  await page.waitForTimeout(160);
  ok(
    'Continue opens inline continuation preview drawer',
    await page.evaluate(
      id => Boolean(document.querySelector(`.card[data-id="${id}"] [data-continue-drawer="1"]`)),
      contCardId
    )
  );
  await page.click(`.card[data-id="${contCardId}"] [data-continue-append="1"]`);
  await page.waitForTimeout(100);
  ok(
    'Append merges suggested continuation cleanly into card text',
    await page.evaluate(
      ({ id, prev }) => {
        const txt = window.__SC__.getDoc().cards.find(c => c.id === id)?.parts[0]?.text || '';
        return txt.length > prev.length && txt.includes('instrument p95 latency');
      },
      { id: contCardId, prev: textBeforeCont }
    )
  );

  // Ask & Debate multi-turn thread drawer + Spawn card with zero overlap
  const countBeforeSpawn = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  await page.click(`.card[data-id="${contCardId}"] [data-a="thread"]`);
  await page.waitForTimeout(60);
  ok('Ask button opens Ask & Debate thread drawer', await page.evaluate(() => Boolean(document.getElementById('thread-drawer'))));
  await page.click('#thread-drawer [data-thread-starter]');
  await page.waitForTimeout(180);
  ok(
    'Thread drawer shows assistant reply and clickable follow-up chips',
    await page.evaluate(() => {
      const d = document.getElementById('thread-drawer');
      return (
        Boolean(d?.querySelector('.thread-turn.assistant')) &&
        (d?.querySelectorAll('[data-thread-followup="1"]').length || 0) >= 2
      );
    })
  );
  await page.click('#thread-drawer [data-thread-spawn]');
  await page.waitForTimeout(100);
  ok(
    'Spawn card from thread creates a linked card with zero overlap against existing cards',
    await page.evaluate((beforeCount) => {
      const d = window.__SC__.getDoc();
      if (d.cards.length !== beforeCount + 1) return false;
      const spawned = d.cards[d.cards.length - 1];
      const hasEdge = d.edges.some(e => e.to === spawned.id && e.label === 'follow-up');
      const sw = spawned.width || 250;
      const sh = 160;
      const overlaps = d.cards.slice(0, -1).some(o => {
        const ow = o.width || 250;
        const oh = 140;
        return spawned.x < o.x + ow && spawned.x + sw > o.x && spawned.y < o.y + oh && spawned.y + sh > o.y;
      });
      return hasEdge && !overlaps;
    }, countBeforeSpawn)
  );
  await page.click('[data-thread-close="1"]');
  await page.waitForTimeout(40);

  // ---------------- v0.2.2: Persistent 2D Quadrant Views, Non-Destructive Edit Exit, Hide Links, Toolbar Discoverability, Palette, Minimap, 150-Card Culling ----------------
  const preQuadCoords = await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    return Object.fromEntries(d.cards.map(c => [c.id, { x: c.x, y: c.y }]));
  });
  const viewsBeforeQuad = await page.evaluate(() => Math.max(1, window.__SC__.getDoc().views?.length || 0));
  await page.click('[data-mode="arrange"]');
  await page.waitForTimeout(50);
  await page.click('[data-arr="quadrant"]');
  await page.waitForTimeout(50);
  await page.click('[data-quad-preset="Effort × Impact"]');
  await page.waitForTimeout(220);

  // Clicking top-bar Edit while arrangement is dirty MUST NOT destroy the 2D quadrant — it shows confirmation prompt
  await page.click('[data-mode="edit"]');
  await page.waitForTimeout(60);
  ok(
    'clicking Edit with unsaved 2D quadrant prompts instead of destroying arrangement',
    await page.evaluate(() =>
      window.__SC__.getMode() === 'arrange' &&
      Boolean(document.getElementById('arrange-exit-prompt')) &&
      Boolean(document.querySelector('[data-quadrant-visual="1"]'))
    )
  );

  // Save as New View & Edit keeps the 2D quadrant active in Edit Mode while preserving Concept Map
  await page.click('[data-arr-exit="save-view"]');
  await page.waitForTimeout(100);
  ok(
    'Save as New View & Edit returns to Edit Mode with persisted 2D quadrant frame and View Tabs',
    await page.evaluate((expectedViews) => {
      const d = window.__SC__.getDoc();
      return (
        window.__SC__.getMode() === 'edit' &&
        Boolean(document.querySelector('[data-quadrant-visual="1"]')) &&
        Boolean(document.getElementById('view-tabs')) &&
        (d.views?.length || 0) === expectedViews
      );
    }, viewsBeforeQuad + 1)
  );

  // Reloading persisted .semcanvas keeps the 2D quadrant view & crosshair intact
  const savedQuadJson = await page.evaluate(() => JSON.stringify(window.__SC__.getDoc()));
  await page.evaluate((raw) => {
    window.dispatchEvent(new MessageEvent('message', { data: { type: 'load', text: raw } }));
  }, savedQuadJson);
  await page.waitForTimeout(80);
  ok(
    'reloading .semcanvas preserves persisted 2D quadrant overlay and view tabs',
    await page.evaluate((expectedViews) =>
      Boolean(document.querySelector('[data-quadrant-visual="1"]')) &&
      (window.__SC__.getDoc().views?.length || 0) === expectedViews,
      viewsBeforeQuad + 1
    )
  );

  // Switching back to Concept Map restores exact original coordinates without losing the Quadrant view
  await page.click('[data-view-select="view-default"]');
  await page.waitForTimeout(100);
  ok(
    'switching back to Concept Map restores exact pre-quadrant coordinates',
    await page.evaluate((orig) => {
      const d = window.__SC__.getDoc();
      return d.cards.every(c => !orig[c.id] || (c.x === orig[c.id].x && c.y === orig[c.id].y));
    }, preQuadCoords)
  );

  // Toggle Hide / Show Links & Bridges via top-bar button & L shortcut without deleting edges
  const edgesBeforeHide = await page.evaluate(() => window.__SC__.getDoc().edges.length);
  await page.click('#links-toggle-btn');
  await page.waitForTimeout(60);
  ok(
    'Hide Links button hides all SVG edge curves while preserving doc.edges',
    await page.evaluate((edgeCount) =>
      document.querySelectorAll('.edge-curve').length === 0 &&
      window.__SC__.getDoc().edges.length === edgeCount
    , edgesBeforeHide)
  );
  await page.keyboard.press('l');
  await page.waitForTimeout(60);
  ok(
    'pressing L restores hidden links & bridges',
    await page.evaluate(() => document.querySelectorAll('.edge-curve').length > 0)
  );

  // Visible top-bar Ask / Debate & Synthesize buttons (with zero selection)
  await page.evaluate(() => window.__SC__.selectCards([]));
  await page.waitForTimeout(30);
  await page.click('#ask-btn');
  await page.waitForTimeout(60);
  ok(
    'top-bar Ask / Debate button opens whole-canvas thread drawer without needing Shift+Drag',
    await page.evaluate(() => {
      const d = document.getElementById('thread-drawer');
      return Boolean(d) && d.textContent.includes('Entire canvas');
    })
  );
  const threadWidthBefore = await page.evaluate(() => document.getElementById('thread-drawer')?.offsetWidth || 0);
  await page.click('[data-thread-fs="up"]');
  await page.click('[data-thread-wide="1"]');
  await page.waitForTimeout(40);
  ok(
    'Ask & Debate drawer supports font-size stepper (15px -> 16px) and panel expansion/resize handle',
    await page.evaluate((prevW) => {
      const d = document.getElementById('thread-drawer');
      const fsVal = d?.querySelector('[data-thread-fs-val="1"]')?.textContent?.trim();
      const hasResize = Boolean(d?.querySelector('[data-thread-resize="1"]'));
      return fsVal === '16px' && hasResize && (d?.offsetWidth || 0) > prevW;
    }, threadWidthBefore)
  );
  await page.click('[data-thread-close="1"]');
  await page.waitForTimeout(40);

  // Arrange bar shows aligned Abstract vs Concrete and Short-term vs Long-term axis presets
  await page.click('[data-mode="arrange"]');
  await page.waitForTimeout(50);
  ok(
    'ArrangeBar shows Abstract vs Concrete and Short-term vs Long-term without misaligned Unicode arrows',
    await page.evaluate(() => {
      const bar = document.getElementById('arrange-bar');
      const text = bar?.textContent || '';
      return (
        text.includes('Abstract vs Concrete') &&
        text.includes('Short-term vs Long-term') &&
        !text.includes('↔')
      );
    })
  );
  await page.click('[data-arr="cancel"]');
  await page.waitForTimeout(40);

  await page.click('#synth-btn');
  await page.waitForTimeout(60);
  ok(
    'top-bar Synthesize button opens Synthesize to Markdown sheet directly',
    await page.evaluate(() => Boolean(document.getElementById('export-sheet')))
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);

  // Upgraded ? Help Guide includes Capabilities tab documenting Ask & Debate, Synthesize, Saved Views, Hide Links
  await page.click('#help-btn');
  await page.waitForTimeout(50);
  await page.click('[data-help-tab="features"]');
  await page.waitForTimeout(40);
  ok(
    'Help (?) Capabilities tab documents Ask & Debate, Synthesize, Saved Views, and Hide Links',
    await page.evaluate(() => {
      const t = document.querySelector('[data-help-features="1"]')?.textContent || '';
      return (
        t.includes('Ask & Debate') &&
        t.includes('Synthesize to Markdown') &&
        t.includes('Saved Spatial Views') &&
        t.includes('Hide / Show Links')
      );
    })
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);

  // Canvas Action Palette (Ctrl+K) + Semantic Minimap (M) + Focus Breadcrumb at Detail zoom
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(60);
  ok(
    'Ctrl+K opens context-aware Canvas Action Palette',
    await page.evaluate(() => Boolean(document.getElementById('action-palette')))
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);

  await page.keyboard.press('m');
  await page.waitForTimeout(50);
  ok(
    'pressing M opens collapsible Semantic Minimap',
    await page.evaluate(() => Boolean(document.getElementById('minimap')))
  );
  await page.keyboard.press('m');
  await page.waitForTimeout(40);

  await page.evaluate(() => window.__SC__.setView({ S: 1.7, PX: 120, PY: 120 }));
  await page.waitForTimeout(60);
  ok(
    'Detail zoom displays Focus Breadcrumb pill',
    await page.evaluate(() => Boolean(document.getElementById('focus-breadcrumb')))
  );

  // Top toolbar spatial-left / AI-right layout + Distill -> Card aligned over group box + Detail-zoom zero overlap
  ok(
    'top toolbar groups Canvas controls on left and AI Reasoning (Goal, Ask, Synthesize) on right',
    await page.evaluate(() => {
      const ids = ['#brand-btn', '#org', '#fit', '#links-toggle-btn', '#spot-btn', '#add', '#imb', '#goal-btn', '#ask-btn', '#synth-btn'];
      const xs = ids.map(sel => document.querySelector(sel)?.getBoundingClientRect().left ?? -1);
      return xs.every(x => x >= 0) && xs.every((x, i) => i === 0 || x > xs[i - 1]);
    })
  );

  // Verify Distill -> Card sits directly over the expanded group box (not sticking out to the right) even when zoomed out
  await page.click('#help-btn');
  await page.waitForTimeout(40);
  await page.click('[data-help-demo="1"]');
  await page.waitForTimeout(40);
  await page.click('[data-load-demo="tasks"]');
  await page.waitForTimeout(140);
  await page.evaluate(() => window.__SC__.setView({ S: 0.72, PX: 40, PY: 100 }));
  await page.waitForTimeout(80);
  ok(
    'Distill -> Card sits flush over the top-right edge of the expanded group box at 0.72x zoom',
    await page.evaluate(() => {
      const gb = document.querySelector('#lk rect.gb')?.getBoundingClientRect();
      const btn = document.querySelector('.group-distill-btn')?.getBoundingClientRect();
      return Boolean(gb && btn) && btn.right <= gb.right + 4 && btn.left >= gb.left - 4;
    })
  );

  // Verify zooming into Abstract tier on Tasks demo compacts oversized vertical gaps cleanly without mutating persisted doc
  await page.evaluate(() => window.__SC__.setView({ S: 0.62, PX: 40, PY: 80 }));
  await page.waitForTimeout(140);
  ok(
    'zooming out to Abstract tier on Tasks demo compacts vertical gaps cleanly without mutating persisted coordinates',
    await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.card:not(.hidden)')]
        .map(el => ({
          id: el.getAttribute('data-id'),
          rect: el.getBoundingClientRect(),
        }))
        .filter(c => c.rect.left < 400)
        .sort((a, b) => a.rect.top - b.rect.top);
      if (cards.length < 2) return false;
      const gapPx = cards[1].rect.top - cards[0].rect.bottom;
      const persisted = window.__SC__.getDoc().cards;
      const firstTwoPersistedGap = Math.abs(persisted[1].y - persisted[0].y);
      return gapPx >= 10 && gapPx <= 45 && firstTwoPersistedGap >= 200;
    })
  );

  // Verify zooming into Detail tier on Tasks demo produces ZERO overlapping cards
  await page.evaluate(() => window.__SC__.setView({ S: 1.65, PX: 40, PY: 80 }));
  await page.waitForTimeout(120);
  ok(
    'zooming into Detail tier on Tasks demo avoids card overlaps',
    await page.evaluate(() => {
      const rects = [...document.querySelectorAll('.card:not(.hidden)')].map(el => el.getBoundingClientRect());
      for (let i = 0; i < rects.length; i += 1) {
        for (let j = i + 1; j < rects.length; j += 1) {
          const a = rects[i];
          const b = rects[j];
          const overlaps = a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2;
          if (overlaps) return false;
        }
      }
      return rects.length >= 2;
    })
  );

  // Verify stale 9-item legacy config auto-upgrades in webview to exact Core 4 + Extended 5 lenses, with zero "persona" wording
  await page.evaluate(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'config',
          config: {
            modelLabel: 'Fake Copilot',
            modelAvailable: true,
            isDemo: false,
            maxConcurrentRequests: 2,
            lensPresets: [
              { id: 'why', label: 'Why?', prompt: 'old' },
              { id: 'reverse', label: 'Reverse', prompt: 'old' },
              { id: 'operational_risks', label: 'Operational Risks', prompt: 'old' },
              { id: 'non_technical', label: 'Non-Technical Reader', prompt: 'old' },
              { id: 'spec_readiness', label: 'Spec Readiness', prompt: 'old' },
              { id: 'skeptical_reviewer', label: 'Skeptical Reviewer', prompt: 'old' },
              { id: 'end_user_friction', label: 'End-User Friction', prompt: 'old' },
              { id: 'first_principles', label: 'First-Principles Core', prompt: 'old' },
              { id: 'second_order', label: 'Second-Order Effects', prompt: 'old' },
            ],
          },
        },
      })
    );
  });
  await page.evaluate(() => window.__SC__.setView({ S: 0.9, PX: 40, PY: 80 }));
  await page.waitForTimeout(80);
  await page.click('.card [data-a="lens"]');
  await page.waitForTimeout(60);
  ok(
    'LensPicker shows exact Core 4 (Curious 9-Year-Old, Skeptical Reviewer, Thoughtful Contrarian, Outside Reader) + More (5) and never shows the word persona',
    await page.evaluate(() => {
      const p = document.querySelector('[data-lens-picker="1"]');
      const txt = p?.textContent || '';
      const ph = p?.querySelector('input')?.getAttribute('placeholder') || '';
      return (
        txt.includes('Curious 9-Year-Old') &&
        txt.includes('Skeptical Reviewer') &&
        txt.includes('Thoughtful Contrarian') &&
        txt.includes('Outside Reader') &&
        txt.includes('+ More (5)') &&
        !txt.includes('Why?') &&
        !/persona/i.test(txt) &&
        !/persona/i.test(ph)
      );
    })
  );
  await page.click('[data-lens-picker="1"] [data-lens-more="1"]');
  await page.waitForTimeout(40);
  ok(
    'LensPicker + More reveals all 5 extended lenses (Patient Teacher, Strict Editor, Seasoned Practitioner, Systems Thinker, Future Historian)',
    await page.evaluate(() => {
      const txt = document.querySelector('[data-lens-picker="1"]')?.textContent || '';
      return (
        txt.includes('Patient Teacher') &&
        txt.includes('Strict Editor') &&
        txt.includes('Seasoned Practitioner') &&
        txt.includes('Systems Thinker') &&
        txt.includes('Future Historian')
      );
    })
  );

  // Verify new cards (+ Note) start wider by default (440px) with lean 4 primary action buttons on a single row
  await page.click('#add');
  await page.waitForTimeout(100);
  const newCardLayout = await page.evaluate(() => {
    const cards = window.__SC__.getDoc().cards;
    const newest = cards[cards.length - 1];
    const el = document.querySelector(`.card[data-id="${newest.id}"]`);
    const rect = el?.getBoundingClientRect();
    const btns = [...(el?.querySelectorAll('.act button') || [])];
    const tops = btns.map(b => Math.round(b.getBoundingClientRect().top));
    const singleRow = tops.length === 4 && Math.max(...tops) - Math.min(...tops) <= 2;
    return {
      width: newest.width,
      btnCount: btns.length,
      singleRow,
      aspectRatio: rect ? +(rect.width / Math.max(1, rect.height)).toFixed(2) : 0,
    };
  });
  ok(
    'new + Note card defaults to wider landscape proportions (440px) fitting all 4 lean primary action buttons on 1 row',
    newCardLayout.width === 440 && newCardLayout.singleRow && newCardLayout.aspectRatio >= 1.5,
    JSON.stringify(newCardLayout)
  );

  // 150-card viewport culling + hysteresis oscillation benchmark
  await page.evaluate(() => {
    const cards150 = Array.from({ length: 150 }, (_, i) => ({
      id: `c_bench_${i}`,
      kind: 'note',
      x: (i % 15) * 480,
      y: Math.floor(i / 15) * 240,
      groupId: null,
      title: `Concept ${i + 1}`,
      summary: `Summary for concept ${i + 1}.`,
      summaryPinned: false,
      status: 'ready',
      parts: [{ id: `p_bench_${i}`, text: `Body prose for concept ${i + 1}.` }],
      source: null,
      svg: null,
    }));
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'load',
          text: JSON.stringify({
            schemaVersion: 2,
            canvasId: 'cv_bench150',
            cards: cards150,
            groups: [],
            edges: [],
            history: [],
          }),
        },
      })
    );
  });
  await page.waitForTimeout(140);
  const benchRes = await page.evaluate(() => {
    window.__SC__.setView({ S: 0.75, PX: 0, PY: 0 });
    const mountedAtSummary = document.querySelectorAll('.card').length;
    // Oscillate inside hysteresis deadband around 0.70 (0.68 <-> 0.72) — must stay at Summary (1)
    window.__SC__.setView({ S: 0.68, PX: 0, PY: 0 });
    const l1 = window.__SC__.getLevel();
    window.__SC__.setView({ S: 0.72, PX: 0, PY: 0 });
    const l2 = window.__SC__.getLevel();
    return {
      total: window.__SC__.getDoc().cards.length,
      mountedAtSummary,
      zeroFlicker: l1 === 1 && l2 === 1,
    };
  });
  ok(
    '150-card benchmark culls DOM nodes to visible viewport with zero zoom-tier hysteresis flicker',
    benchRes.total === 150 && benchRes.mountedAtSummary > 0 && benchRes.mountedAtSummary < 50 && benchRes.zeroFlicker,
    JSON.stringify(benchRes)
  );

  // Welcome-screen orbiting dot grid: active ONLY when there are no notes
  await page.evaluate(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'load',
          text: JSON.stringify({
            schemaVersion: 2,
            canvasId: 'cv_empty_orbit',
            cards: [],
            groups: [],
            edges: [],
            history: [],
          }),
        },
      })
    );
  });
  await page.waitForTimeout(80);
  const orbitCheck1 = await page.evaluate(() => {
    const view = document.getElementById('view');
    const before = view ? getComputedStyle(view, '::before') : null;
    return {
      hasEmptyClass: Boolean(view?.classList.contains('empty-canvas')),
      hasEmptyOverlay: Boolean(document.getElementById('empty')),
      animName: before?.animationName || '',
      transform1: before?.transform || '',
    };
  });
  await page.waitForTimeout(260);
  const orbitCheck2 = await page.evaluate(() => {
    const view = document.getElementById('view');
    const before = view ? getComputedStyle(view, '::before') : null;
    return {
      transform2: before?.transform || '',
    };
  });
  await page.click('#e1');
  await page.waitForTimeout(80);
  const afterNoteOrbit = await page.evaluate(() => {
    const view = document.getElementById('view');
    const before = view ? getComputedStyle(view, '::before') : null;
    const staticBg = view ? getComputedStyle(view).backgroundImage : '';
    return {
      cardCount: window.__SC__.getDoc().cards.length,
      hasEmptyClass: Boolean(view?.classList.contains('empty-canvas')),
      hasEmptyOverlay: Boolean(document.getElementById('empty')),
      animName: before?.animationName || '',
      hasStaticDots: staticBg.includes('radial-gradient'),
    };
  });
  // Verify pure translation matrix (a≈1, b≈0, c≈0, d≈1) with moving tx/ty
  const parseMatrix = (m) => {
    const match = m.match(/matrix\(([^)]+)\)/);
    if (!match) return null;
    return match[1].split(',').map(v => parseFloat(v.trim()));
  };
  const m1 = parseMatrix(orbitCheck1.transform1);
  const m2 = parseMatrix(orbitCheck2.transform2);
  const isPureOrbit =
    Boolean(m1 && m2) &&
    Math.abs(m1[0] - 1) < 0.01 &&
    Math.abs(m1[1]) < 0.01 &&
    Math.abs(m2[0] - 1) < 0.01 &&
    Math.abs(m2[1]) < 0.01 &&
    (Math.abs(m1[4] - m2[4]) > 0.05 || Math.abs(m1[5] - m2[5]) > 0.05);
  ok(
    'empty welcome screen animates dot grid in slow circles and stops as soon as a note exists',
    orbitCheck1.hasEmptyClass &&
      orbitCheck1.hasEmptyOverlay &&
      orbitCheck1.animName === 'emptyGridOrbit' &&
      isPureOrbit &&
      afterNoteOrbit.cardCount === 1 &&
      !afterNoteOrbit.hasEmptyClass &&
      !afterNoteOrbit.hasEmptyOverlay &&
      afterNoteOrbit.animName === 'none' &&
      afterNoteOrbit.hasStaticDots,
    JSON.stringify({ orbitCheck1, orbitCheck2, afterNoteOrbit, isPureOrbit })
  );

  // ---------------- v0.2.3: Markdown List Import, Draggable Unfolded Trays, Clickable Zoom Tiers ----------------
  // 1. Clickable optical zoom tier buttons jump cleanly between Abstract, Summary, and Detail
  await page.click('[data-zoom-tier="abstract"]');
  await page.waitForTimeout(60);
  const tierAbs = await page.evaluate(() => window.__SC__.getLevel());
  await page.click('[data-zoom-tier="detail"]');
  await page.waitForTimeout(60);
  const tierDet = await page.evaluate(() => window.__SC__.getLevel());
  await page.click('[data-zoom-tier="summary"]');
  await page.waitForTimeout(60);
  const tierSum = await page.evaluate(() => window.__SC__.getLevel());
  ok(
    'clickable optical zoom tier buttons switch directly between Abstract, Summary, and Detail',
    tierAbs === 0 && tierDet === 2 && tierSum === 1,
    JSON.stringify({ tierAbs, tierDet, tierSum })
  );

  // 2. Unfolded sibling tray has a draggable header handle that moves all siblings together + Make group button
  await page.click('.card [data-a="unfold"]');
  await page.waitForTimeout(40);
  await page.click('.card [data-a="l:logic"]');
  await page.waitForTimeout(200);
  await page.click('.preview-drawer [data-p="select-all"]');
  await page.click('.preview-drawer [data-p="place"]');
  await page.waitForTimeout(120);
  await page.click('#fit');
  await page.waitForTimeout(100);
  const trayBefore = await page.evaluate(() => {
    const handle = document.querySelector('[data-tray-drag]');
    const parentId = handle?.getAttribute('data-tray-drag') || '';
    const r = handle?.getBoundingClientRect();
    const sibs = window.__SC__.getDoc().cards.filter(c => c.unfoldMeta?.parentCardId === parentId);
    return {
      parentId,
      hasPromote: Boolean(document.querySelector('[data-tray-promote]')),
      rect: r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null,
      xs: sibs.map(s => s.x),
      ys: sibs.map(s => s.y),
    };
  });
  if (trayBefore.rect) {
    await page.mouse.move(trayBefore.rect.x, trayBefore.rect.y);
    await page.mouse.down();
    await page.mouse.move(trayBefore.rect.x + 80, trayBefore.rect.y + 40, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(80);
  }
  const trayAfterDrag = await page.evaluate((parentId) => {
    const sibs = window.__SC__.getDoc().cards.filter(c => c.unfoldMeta?.parentCardId === parentId);
    return { xs: sibs.map(s => s.x), ys: sibs.map(s => s.y) };
  }, trayBefore.parentId);
  const allMovedTogether =
    trayBefore.xs.length >= 2 &&
    trayAfterDrag.xs.length === trayBefore.xs.length &&
    trayAfterDrag.xs.every((x, i) => x > trayBefore.xs[i] + 20) &&
    trayAfterDrag.ys.every((y, i) => y > trayBefore.ys[i] + 10);
  await page.click('[data-tray-promote]');
  await page.waitForTimeout(80);
  const trayPromoted = await page.evaluate((parentId) => {
    const doc = window.__SC__.getDoc();
    const sibs = doc.cards.filter(c => c.unfoldMeta?.parentCardId === parentId);
    return sibs.length >= 2 && sibs.every(s => Boolean(s.groupId)) && doc.groups.length >= 1;
  }, trayBefore.parentId);
  ok(
    'unfolded sibling tray header drags all unfolded notes together and promotes into a named group',
    Boolean(trayBefore.parentId) && trayBefore.hasPromote && allMovedTogether && trayPromoted,
    JSON.stringify({ trayBefore, trayAfterDrag, allMovedTogether, trayPromoted })
  );

  // 3. Markdown checklist/bullet list import defaults to List Items and imports each item as its own grouped card
  await sendHost(page, {
    type: 'importText',
    title: 'Sprint Checklist',
    text: [
      '# Sprint Checklist',
      '',
      '## Launch Blockers',
      '- [ ] **Fix Checkout Lag**: Payment form stalls on Android.',
      '- [x] **Audit API Limits**: Load-test webhook bursts at 5x.',
      '',
      '## Polish',
      '1. Update onboarding walkthrough GIFs',
      '2. Verify dark-mode contrast ratios',
    ].join('\n'),
    src: { type: 'file', uri: 'file:///ws/tasks.md', title: 'tasks.md' },
  });
  await page.waitForTimeout(100);
  const listSheetState = await page.evaluate(() => ({
    hasListMode: Boolean(document.querySelector('[data-imp-mode="list"]')),
    listActiveByDefault: Boolean(document.querySelector('[data-imp-mode="list"].active')),
    hasListPicker: Boolean(document.querySelector('[data-imp-list-picker="1"]')),
  }));
  const countBeforeListImport = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  await page.click('[data-imp-confirm="1"]');
  await page.waitForTimeout(120);
  const afterListImport = await page.evaluate((prevCount) => {
    const d = window.__SC__.getDoc();
    const added = d.cards.slice(prevCount);
    return {
      addedCount: added.length,
      titles: added.map(c => c.title),
      doneAccent: added.find(c => c.title.includes('Audit API Limits'))?.attributes?.role || '',
      todoAccent: added.find(c => c.title.includes('Fix Checkout Lag'))?.attributes?.role || '',
      groupLabels: d.groups.map(g => g.label),
    };
  }, countBeforeListImport);
  ok(
    'Markdown bullet & checklist import defaults to List Items and creates one card per item grouped by heading',
    listSheetState.hasListMode &&
      listSheetState.listActiveByDefault &&
      listSheetState.hasListPicker &&
      afterListImport.addedCount === 4 &&
      afterListImport.doneAccent === 'Done' &&
      afterListImport.todoAccent === 'To Do' &&
      afterListImport.groupLabels.includes('Launch Blockers') &&
      afterListImport.groupLabels.includes('Polish'),
    JSON.stringify({ listSheetState, afterListImport })
  );

  // 4. Holding Shift lights up #shift-hint + #view.shift-mode, and dragging any selected card moves all selected cards together
  await page.evaluate(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'load',
          text: JSON.stringify({
            schemaVersion: 2,
            canvasId: 'cv_multidrag',
            cards: [
              {
                id: 'c_md_1',
                kind: 'note',
                x: 80,
                y: 120,
                width: 320,
                groupId: null,
                title: 'Card One',
                summary: 'First ungrouped card.',
                summaryPinned: false,
                status: 'ready',
                parts: [{ id: 'p_md_1', text: 'First ungrouped card.' }],
                source: null,
                svg: null,
              },
              {
                id: 'c_md_2',
                kind: 'note',
                x: 460,
                y: 120,
                width: 320,
                groupId: null,
                title: 'Card Two',
                summary: 'Second ungrouped card.',
                summaryPinned: false,
                status: 'ready',
                parts: [{ id: 'p_md_2', text: 'Second ungrouped card.' }],
                source: null,
                svg: null,
              },
            ],
            groups: [],
            edges: [],
            history: [],
          }),
        },
      })
    );
  });
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__SC__.setView({ S: 0.9, PX: 40, PY: 40 }));
  await page.waitForTimeout(60);

  await page.keyboard.down('Shift');
  await page.waitForTimeout(40);
  const shiftOnState = await page.evaluate(() => ({
    hasShiftMode: Boolean(document.getElementById('view')?.classList.contains('shift-mode')),
    hasShiftActive: Boolean(document.getElementById('shift-hint')?.classList.contains('shift-active')),
    hintText: document.getElementById('shift-hint')?.textContent || '',
  }));
  // Shift+click both cards to multi-select them without grouping
  const mdRects = await page.evaluate(() => {
    const r1 = document.querySelector('.card[data-id="c_md_1"] .hd').getBoundingClientRect();
    const r2 = document.querySelector('.card[data-id="c_md_2"] .hd').getBoundingClientRect();
    return {
      c1: { x: r1.x + r1.width / 2, y: r1.y + r1.height / 2 },
      c2: { x: r2.x + r2.width / 2, y: r2.y + r2.height / 2 },
    };
  });
  await page.mouse.click(mdRects.c1.x, mdRects.c1.y);
  await page.mouse.click(mdRects.c2.x, mdRects.c2.y);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(60);

  const shiftOffState = await page.evaluate(() => ({
    hasShiftMode: Boolean(document.getElementById('view')?.classList.contains('shift-mode')),
    hasShiftActive: Boolean(document.getElementById('shift-hint')?.classList.contains('shift-active')),
    selBarText: document.getElementById('sel-bar')?.textContent || '',
  }));

  // Now drag Card One — BOTH Card One and Card Two must move together by the same delta!
  await page.mouse.move(mdRects.c1.x, mdRects.c1.y);
  await page.mouse.down();
  await page.mouse.move(mdRects.c1.x + 90, mdRects.c1.y + 63, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(80);

  const afterMultiDrag = await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    const c1 = d.cards.find(c => c.id === 'c_md_1');
    const c2 = d.cards.find(c => c.id === 'c_md_2');
    return {
      dx1: c1.x - 80,
      dy1: c1.y - 120,
      dx2: c2.x - 460,
      dy2: c2.y - 120,
      stillSelected: document.querySelectorAll('.card.selected').length,
      mergeSheetOpen: Boolean(document.getElementById('intent')),
    };
  });
  ok(
    'holding Shift activates visible modifier HUD and dragging a multi-selection moves all selected cards together',
    shiftOnState.hasShiftMode &&
      shiftOnState.hasShiftActive &&
      !shiftOffState.hasShiftMode &&
      !shiftOffState.hasShiftActive &&
      shiftOffState.selBarText.includes('drag to move') &&
      afterMultiDrag.dx1 > 50 &&
      afterMultiDrag.dy1 > 30 &&
      afterMultiDrag.dx1 === afterMultiDrag.dx2 &&
      afterMultiDrag.dy1 === afterMultiDrag.dy2 &&
      afterMultiDrag.stillSelected === 2 &&
      !afterMultiDrag.mergeSheetOpen,
    JSON.stringify({ shiftOnState, shiftOffState, afterMultiDrag })
  );

  // =========================================================================
  // v0.2.4 Ergonomics, Manual Spatial Controls, Drag-into-Group & Safe Markdown
  // =========================================================================

  // 1. Double-clicking empty canvas creates a true blank note with placeholder
  await page.evaluate(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'load',
          text: JSON.stringify({
            schemaVersion: 2,
            canvasId: 'cv_v024',
            cards: [],
            groups: [],
            edges: [],
            history: [],
          }),
        },
      })
    );
  });
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__SC__.setView({ S: 1.6, PX: 100, PY: 100 }));
  await page.waitForTimeout(60);

  // Double-click empty backdrop near top-left of viewport (away from welcome modal buttons)
  await page.mouse.dblclick(140, 140);
  await page.waitForTimeout(120);
  const dblClickState = await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    const ta = document.querySelector('.card textarea');
    return {
      count: d.cards.length,
      partText: d.cards[0]?.parts?.[0]?.text,
      placeholder: ta?.getAttribute('placeholder') || '',
      cardX: d.cards[0]?.x,
      cardY: d.cards[0]?.y,
    };
  });
  ok(
    'double-clicking empty canvas creates a blank note with empty prose and placeholder',
    dblClickState.count === 1 &&
      dblClickState.partText === '' &&
      dblClickState.placeholder === 'Write your idea…',
    JSON.stringify(dblClickState)
  );

  // 2. Smart Paste: checklist -> ImportSheet (List Items); short text -> instant note; URL -> importUrl
  await page.evaluate(() => {
    // Blur any focused textarea so canvas paste listener fires
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const dt = new DataTransfer();
    dt.setData('text/plain', '- [ ] First pasted task\n- [ ] Second pasted task');
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(100);
  const pasteListState = await page.evaluate(() => {
    const sheet = document.querySelector('.import-sheet');
    const activeTab = document.querySelector('.import-mode-card.active')?.getAttribute('data-imp-mode') || '';
    return { open: Boolean(sheet), activeTab };
  });
  // Close ImportSheet
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);

  // Short text paste -> creates card directly without ImportSheet
  const cardsBeforeShortPaste = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const dt = new DataTransfer();
    dt.setData('text/plain', 'Short standalone thought pasted onto canvas.');
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(120);
  const pasteShortState = await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    return {
      count: d.cards.length,
      sheetOpen: Boolean(document.querySelector('.import-sheet')),
      hasText: d.cards.some(c => c.parts.some(p => p.text.includes('Short standalone thought'))),
    };
  });

  // Single URL paste -> sends importUrl to host
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.__out.length = 0;
    const dt = new DataTransfer();
    dt.setData('text/plain', 'https://example.com/smart-paste-article');
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(80);
  const pasteUrlMsg = await page.evaluate(() =>
    window.__out.find(m => m.type === 'importUrl')
  );
  ok(
    'smart Ctrl/Cmd+V routes bullet lists to ImportSheet, short text to instant cards, and URLs to importUrl',
    pasteListState.open &&
      pasteListState.activeTab === 'list' &&
      !pasteShortState.sheetOpen &&
      pasteShortState.count === cardsBeforeShortPaste + 1 &&
      pasteShortState.hasText &&
      pasteUrlMsg?.url === 'https://example.com/smart-paste-article',
    JSON.stringify({ pasteListState, pasteShortState, pasteUrlMsg })
  );

  // 3. Manual Color Swatches (Card More menu + SelectionBar), Manual Link, MergeSheet 5-button zero overflow,
  //    Drag-into-Group, Ctrl+A / Ctrl+D / Ctrl+Z / Ctrl+Shift+Z, and XSS-safe Markdown in ThreadDrawer
  await page.evaluate(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'load',
          text: JSON.stringify({
            schemaVersion: 2,
            canvasId: 'cv_v024_spatial',
            cards: [
              {
                id: 'c_sp_1',
                kind: 'note',
                x: 80,
                y: 120,
                width: 300,
                groupId: 'g_sp_1',
                title: 'Grouped Core',
                summary: 'Inside the existing group.',
                summaryPinned: false,
                status: 'ready',
                parts: [{ id: 'p_sp_1', text: 'Inside the existing group.' }],
                source: null,
                svg: null,
              },
              {
                id: 'c_sp_2',
                kind: 'note',
                x: 420,
                y: 120,
                width: 300,
                groupId: 'g_sp_1',
                title: 'Grouped Second',
                summary: 'Also inside the existing group.',
                summaryPinned: false,
                status: 'ready',
                parts: [{ id: 'p_sp_2', text: 'Also inside the existing group.' }],
                source: null,
                svg: null,
              },
              {
                id: 'c_sp_free',
                kind: 'note',
                x: 860,
                y: 120,
                width: 300,
                groupId: null,
                title: 'Free Card',
                summary: 'Ungrouped note ready to color, link, or drag into group.',
                summaryPinned: false,
                status: 'ready',
                parts: [{ id: 'p_sp_free', text: 'Ungrouped note ready to color, link, or drag into group.' }],
                source: null,
                svg: null,
              },
            ],
            groups: [{ id: 'g_sp_1', label: 'Core Cluster', cardIds: ['c_sp_1', 'c_sp_2'] }],
            edges: [],
            history: [],
          }),
        },
      })
    );
  });
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__SC__.setView({ S: 0.85, PX: 40, PY: 80 }));
  await page.waitForTimeout(80);

  // 3a. Card More menu manual color swatch (zero LLM call)
  await page.evaluate(() => {
    window.__out.length = 0;
  });
  await page.click('.card[data-id="c_sp_free"] button[data-a="more"]');
  await page.waitForTimeout(60);
  await page.click('.card[data-id="c_sp_free"] button[data-card-swatch="amber"]');
  await page.waitForTimeout(80);
  const cardColorState = await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    const card = d.cards.find(c => c.id === 'c_sp_free');
    const el = document.querySelector('.card[data-id="c_sp_free"]');
    const llmCalls = window.__out.filter(m => m.type === 'llm').length;
    return {
      modelAccent: card?.attributes?.accent,
      domAccent: el?.getAttribute('data-accent'),
      llmCalls,
    };
  });
  ok(
    'card More menu color swatch sets manual accent with zero LLM calls',
    cardColorState.modelAccent === 'amber' &&
      cardColorState.domAccent === 'amber' &&
      cardColorState.llmCalls === 0,
    JSON.stringify(cardColorState)
  );

  // 3b. SelectionBar manual Color popover (unclipped) + Manual Link button (zero LLM call)
  await page.keyboard.down('Shift');
  await page.click('.card[data-id="c_sp_2"] .hd');
  await page.click('.card[data-id="c_sp_free"] .hd');
  await page.keyboard.up('Shift');
  await page.waitForTimeout(60);

  await page.evaluate(() => {
    window.__out.length = 0;
  });
  await page.click('[data-sel="color"]');
  await page.waitForTimeout(60);
  const colorPopCheck = await page.evaluate(() => {
    const pop = document.querySelector('[data-sel-color-pop="1"]');
    if (!pop) return { visible: false };
    const r = pop.getBoundingClientRect();
    return {
      visible: r.width > 120 && r.height >= 24,
      withinViewport: r.top >= 0 && r.left >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight,
    };
  });
  await page.click('[data-sel-color-pop="1"] [data-swatch="teal"]');
  await page.waitForTimeout(60);
  await page.click('[data-sel="link"]');
  await page.waitForTimeout(80);
  const selManualState = await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    const c2 = d.cards.find(c => c.id === 'c_sp_2');
    const cf = d.cards.find(c => c.id === 'c_sp_free');
    const manualEdge = d.edges.find(e => e.kind === 'manual');
    const llmCalls = window.__out.filter(m => m.type === 'llm').length;
    return {
      c2Accent: c2?.attributes?.accent,
      cfAccent: cf?.attributes?.accent,
      manualEdge,
      llmCalls,
    };
  });
  ok(
    'SelectionBar manual Color popover is unclipped and Link connects 2 notes with a solid manual edge and zero LLM calls',
    colorPopCheck.visible &&
      colorPopCheck.withinViewport &&
      selManualState.c2Accent === 'teal' &&
      selManualState.cfAccent === 'teal' &&
      selManualState.manualEdge?.style === 'solid' &&
      selManualState.llmCalls === 0,
    JSON.stringify({ colorPopCheck, selManualState })
  );

  // 3c. MergeSheet renders all 5 buttons (including Link) with zero horizontal overflow
  await page.click('[data-sel="merge"]');
  await page.waitForTimeout(60);
  const merge5Check = await page.evaluate(() => {
    const sheet = document.getElementById('intent');
    if (!sheet) return { open: false };
    const sr = sheet.getBoundingClientRect();
    const btns = [...sheet.querySelectorAll('.ib button')];
    const maxOverflow = Math.max(...btns.map(b => b.getBoundingClientRect().right - sr.right));
    return {
      open: true,
      btnCount: btns.length,
      hasLinkBtn: Boolean(sheet.querySelector('[data-i="link"]')),
      maxOverflow,
    };
  });
  await page.click('#itx');
  await page.waitForTimeout(60);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  ok(
    'MergeSheet displays all 5 options including Link with zero horizontal overflow',
    merge5Check.open && merge5Check.btnCount === 5 && merge5Check.hasLinkBtn && merge5Check.maxOverflow <= 1,
    JSON.stringify(merge5Check)
  );

  // 3d. Drag ungrouped card into existing expanded group box -> highlights drop target & joins group
  const dragTargets = await page.evaluate(() => {
    const freeHd = document.querySelector('.card[data-id="c_sp_free"] .hd').getBoundingClientRect();
    const gb = document.querySelector('#lk .gb').getBoundingClientRect();
    return {
      fromX: freeHd.x + freeHd.width / 2,
      fromY: freeHd.y + freeHd.height / 2,
      // Drop inside the lower-center of the group frame (not directly overlapping card center to avoid merge)
      toX: gb.x + gb.width * 0.5,
      toY: gb.y + gb.height - 14,
    };
  });
  await page.mouse.move(dragTargets.fromX, dragTargets.fromY);
  await page.mouse.down();
  await page.mouse.move(dragTargets.toX, dragTargets.toY, { steps: 10 });
  await page.waitForTimeout(50);
  const dropHighlightActive = await page.evaluate(() =>
    Boolean(document.querySelector('#lk .gb.gb-drop-target'))
  );
  await page.mouse.up();
  await page.waitForTimeout(80);
  const afterGroupDrop = await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    return {
      freeGroupId: d.cards.find(c => c.id === 'c_sp_free')?.groupId,
      mergeSheetOpen: Boolean(document.getElementById('intent')),
    };
  });
  ok(
    'dragging an ungrouped card into an expanded group box highlights drop target and joins the group',
    dropHighlightActive && afterGroupDrop.freeGroupId === 'g_sp_1' && !afterGroupDrop.mergeSheetOpen,
    JSON.stringify({ dropHighlightActive, afterGroupDrop })
  );

  // 3e. Ctrl+A selects all, Ctrl+D duplicates selection, Ctrl+Z / Ctrl+Shift+Z send host undo/redo
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(60);
  const selectAllCount = await page.evaluate(() => document.querySelectorAll('.card.selected').length);

  await page.keyboard.press('Control+d');
  await page.waitForTimeout(80);
  const afterDup = await page.evaluate(() => ({
    totalCards: window.__SC__.getDoc().cards.length,
    selectedCount: document.querySelectorAll('.card.selected').length,
  }));

  await page.evaluate(() => {
    window.__out.length = 0;
  });
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+Shift+Z');
  await page.waitForTimeout(60);
  const undoRedoTypes = await page.evaluate(() =>
    window.__out.filter(m => m.type === 'undo' || m.type === 'redo').map(m => m.type)
  );
  ok(
    'Ctrl+A selects all notes, Ctrl+D duplicates selection, and Ctrl+Z / Ctrl+Shift+Z trigger host undo/redo',
    selectAllCount === 3 &&
      afterDup.totalCards === 6 &&
      afterDup.selectedCount === 3 &&
      undoRedoTypes.includes('undo') &&
      undoRedoTypes.includes('redo'),
    JSON.stringify({ selectAllCount, afterDup, undoRedoTypes })
  );

  // 3f. XSS-safe Markdown rendering in ThreadDrawer
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  await page.click('#ask-btn');
  await page.waitForTimeout(80);
  await page.fill('[data-thread-input="1"]', 'Please respond with TEST_MARKDOWN_XSS');
  await page.click('[data-thread-send="1"]');
  await page.waitForTimeout(160);
  const mdCheck = await page.evaluate(() => {
    const bubble = document.querySelector('.thread-turn.assistant .md-view');
    return {
      hasView: Boolean(bubble),
      hasStrong: Boolean(bubble?.querySelector('strong')),
      hasCode: Boolean(bubble?.querySelector('code')),
      hasList: (bubble?.querySelectorAll('ul.md-list li').length || 0) === 2,
      hasScriptTag: Boolean(bubble?.querySelector('script')),
      xssFired: Boolean(window.__xssFired),
    };
  });
  ok(
    'Ask & Debate renders rich Markdown (bold, code, lists) safely without executing injected script tags',
    mdCheck.hasView &&
      mdCheck.hasStrong &&
      mdCheck.hasCode &&
      mdCheck.hasList &&
      !mdCheck.hasScriptTag &&
      !mdCheck.xssFired,
    JSON.stringify(mdCheck)
  );

  // 3g. v0.2.5 Unified 3-dots Canvas Menu (merged Export + Settings, Theme Picker, BYOK/Ollama)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50);
  const toolbarMergedCheck = await page.evaluate(() => ({
    hasMoreBtn: Boolean(document.getElementById('more-menu-btn')),
    hasOldExpBtn: Boolean(document.getElementById('exp-btn')),
    hasOldGearBtn: Boolean(document.getElementById('gear')),
  }));
  await page.click('#more-menu-btn');
  await page.waitForTimeout(60);
  await page.evaluate(() => {
    window.__out.length = 0;
  });
  await page.click('[data-theme-pick="paper-light"]');
  await page.waitForTimeout(60);
  const paperCheck = await page.evaluate(() => ({
    rootTheme: document.documentElement.dataset.theme,
    colorSchemeMeta: document.querySelector('meta[name="color-scheme"]')?.getAttribute('content'),
    sentTheme: window.__out.find(m => m.type === 'setTheme')?.theme,
  }));
  await page.click('[data-theme-pick="auto"]');
  await page.waitForTimeout(60);
  await page.click('#configure-provider-btn');
  await page.waitForTimeout(60);
  const autoAndProviderCheck = await page.evaluate(() => ({
    rootThemeAfterAuto: document.documentElement.dataset.theme ?? null,
    colorSchemeAfterAuto: document.querySelector('meta[name="color-scheme"]')?.getAttribute('content'),
    sentConfigureProvider: window.__out.some(m => m.type === 'configureProvider'),
  }));
  ok(
    'Unified 3-dots Canvas Menu merges Export & Settings, switches themes cleanly, and triggers BYOK/Ollama config',
    toolbarMergedCheck.hasMoreBtn &&
      !toolbarMergedCheck.hasOldExpBtn &&
      !toolbarMergedCheck.hasOldGearBtn &&
      paperCheck.rootTheme === 'paper-light' &&
      paperCheck.colorSchemeMeta === 'light' &&
      paperCheck.sentTheme === 'paper-light' &&
      autoAndProviderCheck.rootThemeAfterAuto === null &&
      autoAndProviderCheck.colorSchemeAfterAuto === 'light dark' &&
      autoAndProviderCheck.sentConfigureProvider === true,
    JSON.stringify({ toolbarMergedCheck, paperCheck, autoAndProviderCheck })
  );

  // 3h. v0.2.9 UX Ergonomics: AI pill, destructive Undo toast, Reader close-save & shortcuts, Summary Esc cancel, +/- zoom, backdrop dismiss & Visual Guide
  await page.evaluate(() => {
    window.__out.length = 0;
  });
  await page.click('#ai-status-pill');
  await page.waitForTimeout(50);
  const aiPillCheck = await page.evaluate(() => ({
    pillVisible: Boolean(document.getElementById('ai-status-pill')),
    sentPickModel: window.__out.some(m => m.type === 'pickModel'),
  }));
  ok(
    'v0.2.9: Toolbar AI status pill displays active AI engine and triggers model picker on click',
    aiPillCheck.pillVisible && aiPillCheck.sentPickModel,
    JSON.stringify(aiPillCheck)
  );

  // Destructive delete shows interactive Undo toast that restores deleted card immediately
  const cardsBeforeDel = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  const delCardId = await page.evaluate(() => window.__SC__.getDoc().cards[0].id);
  await page.evaluate(id => window.__SC__.selectCards([id]), delCardId);
  await page.waitForTimeout(40);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(80);
  const countAfterDel = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  const hasUndoToast = await page.evaluate(
    () => document.querySelector('#toast.on [data-toast-action="1"]')?.textContent?.trim() === 'Undo'
  );
  await page.click('#toast [data-toast-action="1"]');
  await page.waitForTimeout(80);
  const countAfterUndo = await page.evaluate(() => window.__SC__.getDoc().cards.length);
  ok(
    'v0.2.9: Deleting a card surfaces an interactive Undo toast that restores the card on click',
    countAfterDel === cardsBeforeDel - 1 && hasUndoToast && countAfterUndo === cardsBeforeDel,
    JSON.stringify({ cardsBeforeDel, countAfterDel, hasUndoToast, countAfterUndo })
  );

  // ReaderModal saves title on X close, supports Ctrl+B bold, Ctrl+Enter in Split mode, and double-click Preview -> Write
  const readerTestId = await page.evaluate(() => window.__SC__.getDoc().cards[0].id);
  await page.evaluate(id => {
    const c = window.__SC__.getDoc().cards.find(x => x.id === id);
    window.__SC__.setView({ S: 1.0, PX: 420 - c.x, PY: 220 - c.y });
    window.__SC__.selectCards([id]);
  }, readerTestId);
  await page.waitForTimeout(80);
  await page.keyboard.press('Shift+Enter');
  await page.waitForSelector('#reader-sheet', { timeout: 5000 });
  // Double-click Preview enters Write mode
  await page.dblclick('[data-reader-preview="1"]');
  await page.waitForTimeout(60);
  const enteredWriteOnDblClick = await page.evaluate(() =>
    Boolean(document.querySelector('#reader-sheet textarea[data-reader-part="0"]'))
  );
  // Ctrl+B inserts bold markdown
  await page.focus('#reader-sheet textarea[data-reader-part="0"]');
  await page.keyboard.press('Control+b');
  await page.waitForTimeout(60);
  const boldInserted = await page.evaluate(() =>
    (document.querySelector('#reader-sheet textarea[data-reader-part="0"]')?.value || '').includes('**')
  );
  // Switch to Split mode and close via Ctrl+Enter
  await page.click('[data-reader-mode="split"]');
  await page.waitForTimeout(50);
  await page.focus('#reader-sheet textarea[data-reader-part="0"]');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(60);
  const closedFromSplit = await page.evaluate(() => !document.getElementById('reader-sheet'));
  // Re-open, edit title without blurring, and click X close button -> title must persist!
  await page.evaluate(id => window.__SC__.selectCards([id]), readerTestId);
  await page.keyboard.press('Shift+Enter');
  await page.waitForSelector('#reader-sheet', { timeout: 5000 });
  await page.fill('[data-reader-title="1"]', 'Edited Title Via X Close');
  await page.click('[data-reader-close="1"]');
  await page.waitForTimeout(60);
  const savedTitleOnX = await page.evaluate(
    id => window.__SC__.getDoc().cards.find(c => c.id === id)?.title,
    readerTestId
  );
  ok(
    'v0.2.9: Card Editor supports dblclick Preview->Write, Ctrl+B bold, Ctrl+Enter in Split, and commits title on X close',
    enteredWriteOnDblClick && boldInserted && closedFromSplit && savedTitleOnX === 'Edited Title Via X Close',
    JSON.stringify({ enteredWriteOnDblClick, boldInserted, closedFromSplit, savedTitleOnX })
  );

  // CardView inline summary Escape cancels edit without saving
  const origSummary = await page.evaluate(
    id => window.__SC__.getDoc().cards.find(c => c.id === id)?.summary || '',
    readerTestId
  );
  await page.click(`.card[data-id="${readerTestId}"] [data-a="edit"]`);
  await page.waitForSelector(`.card[data-id="${readerTestId}"] textarea.synta`, { timeout: 3000 });
  await page.fill(`.card[data-id="${readerTestId}"] textarea.synta`, 'SHOULD_BE_CANCELLED_SUMMARY');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  const summaryAfterEsc = await page.evaluate(
    id => window.__SC__.getDoc().cards.find(c => c.id === id)?.summary || '',
    readerTestId
  );
  ok(
    'v0.2.9: Pressing Escape cancels inline summary editing without saving',
    summaryAfterEsc === origSummary && !summaryAfterEsc.includes('SHOULD_BE_CANCELLED'),
    JSON.stringify({ origSummary, summaryAfterEsc })
  );

  // + and - keyboard shortcuts zoom in and out
  const scaleBeforeKeyZoom = await page.evaluate(() => window.__SC__.getView().S);
  await page.keyboard.press('=');
  await page.waitForTimeout(60);
  const scaleAfterZoomIn = await page.evaluate(() => window.__SC__.getView().S);
  await page.keyboard.press('-');
  await page.waitForTimeout(60);
  const scaleAfterZoomOut = await page.evaluate(() => window.__SC__.getView().S);
  ok(
    'v0.2.9: Keyboard +/= and - shortcuts zoom in and out smoothly',
    scaleAfterZoomIn > scaleBeforeKeyZoom + 0.05 && scaleAfterZoomOut < scaleAfterZoomIn - 0.05,
    JSON.stringify({ scaleBeforeKeyZoom, scaleAfterZoomIn, scaleAfterZoomOut })
  );

  // Backdrop click dismisses ExportSheet cleanly
  await page.click('#synth-btn');
  await page.waitForSelector('#export-sheet', { timeout: 3000 });
  await page.mouse.click(8, 8);
  await page.waitForTimeout(60);
  ok(
    'v0.2.9: Clicking backdrop dismisses Synthesize ExportSheet consistently',
    await page.evaluate(() => !document.getElementById('export-sheet'))
  );

  // In-App Visual Guide opens from ? Help popover, aligns Docs link button, renders all 7 SVGs with zero text overflow and zero em dashes
  await page.click('#help-btn');
  await page.waitForSelector('[data-help-visual-guide="1"]', { timeout: 3000 });
  const helpDocsCheck = await page.evaluate(() => {
    const aboutBtn = document.querySelector('#helpm [data-help-about="1"]');
    const docsLink = document.querySelector('#helpm .help-docs-link');
    if (!aboutBtn || !docsLink) return { ok: false };
    const aR = aboutBtn.getBoundingClientRect();
    const dR = docsLink.getBoundingClientRect();
    const aCs = getComputedStyle(aboutBtn);
    const dCs = getComputedStyle(docsLink);
    return {
      ok:
        Math.abs(aR.height - dR.height) <= 2 &&
        aCs.borderRadius === dCs.borderRadius &&
        dCs.textDecorationLine === 'none',
      aH: aR.height,
      dH: dR.height,
      aRad: aCs.borderRadius,
      dRad: dCs.borderRadius,
    };
  });
  ok(
    'v0.2.9: Help popover Docs link matches button height, border-radius, and styling',
    helpDocsCheck.ok,
    JSON.stringify(helpDocsCheck)
  );
  await page.click('[data-help-visual-guide="1"]');
  await page.waitForSelector('#visual-guide-dialog[open]', { timeout: 3000 });
  const vgCheck = await page.evaluate(() => {
    const dlg = document.getElementById('visual-guide-dialog');
    const svgs = [...dlg.querySelectorAll('svg.vg-svg')];
    const overflows = [];
    for (const svg of svgs) {
      const title = svg.querySelector('title')?.textContent || '';
      const rects = [...svg.querySelectorAll('rect')].map(r => {
        const b = r.getBBox();
        return { cls: r.getAttribute('class') || '', x: b.x, y: b.y, w: b.width, h: b.height };
      });
      const bg = rects.find(r => r.cls.includes('vg-canvas-bg'));
      for (const txt of svg.querySelectorAll('text')) {
        const b = txt.getBBox();
        const str = (txt.textContent || '').trim();
        if (!str || b.width === 0) continue;
        if (bg && (b.x < bg.x + 2 || b.x + b.width > bg.x + bg.w - 2)) {
          overflows.push({ title, str, reason: 'outside-canvas', b });
        }
        // Check centered text inside pill/strip/card rects that vertically contain this text
        const anchor = txt.getAttribute('text-anchor');
        if (anchor === 'middle') {
          const cx = b.x + b.width / 2;
          const cy = b.y + b.height / 2;
          const host = rects
            .filter(
              r =>
                !r.cls.includes('vg-canvas-bg') &&
                !r.cls.includes('vg-group-bg') &&
                cx >= r.x &&
                cx <= r.x + r.w &&
                cy >= r.y &&
                cy <= r.y + r.h
            )
            .sort((a, b2) => a.w * a.h - b2.w * b2.h)[0];
          if (host) {
            const pad = host.w <= 16 ? 0 : 2;
            if (b.x < host.x + pad || b.x + b.width > host.x + host.w - pad) {
              overflows.push({ title, str, reason: 'overflows-host', b, host });
            }
          }
        }
      }
    }
    const textAll = dlg.textContent || '';
    return {
      sections: dlg.querySelectorAll('[data-vg-section]').length,
      svgs: svgs.length,
      overflows,
      hasEmDash: textAll.includes('—'),
    };
  });
  await page.click('[data-vg-ok="1"]');
  await page.waitForTimeout(50);
  const vgClosed = await page.evaluate(
    () => !document.querySelector('#visual-guide-dialog[open]')
  );
  ok(
    'v0.2.9: In-app Visual Guide renders all 7 SVGs with zero text overflow, zero em dashes, and closes cleanly',
    vgCheck.sections === 7 &&
      vgCheck.svgs === 7 &&
      vgCheck.overflows.length === 0 &&
      !vgCheck.hasEmDash &&
      vgClosed,
    JSON.stringify({ vgCheck, vgClosed })
  );

  ok('no uncaught page errors', errs.length === 0, errs.join(' | '));

  console.log(log.join('\n') + `\n\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
