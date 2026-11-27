import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const distDir = path.resolve('dist');
const webviewJs = fs.readFileSync(path.join(distDir, 'webview.js'), 'utf8');
const canvasCss = fs.readFileSync(path.join(distDir, 'canvas.css'), 'utf8');

const PRELUDE = `
window.__out = [];
let savedState = null;
window.__failCode = null;

function fakeReply(prompt) {
  if (prompt.includes('thumbnail illustration representing this idea as SVG')) {
    return '<svg viewBox="0 0 120 80"><rect width="120" height="80" fill="#e4ebff"/><circle cx="60" cy="40" r="20" fill="#2f5bea"/></svg>';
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
  if (prompt.includes('key concrete elements')) {
    return JSON.stringify([
      { title: 'Term', kind: 'term', text: 'Key term.' },
      { title: 'Figure', kind: 'figure', text: 'Quantity mentioned.' },
      { title: 'Open Question', kind: 'question', text: 'What is missing?' }
    ]);
  }
  if (prompt.includes('concrete, specific, distinct examples')) {
    return JSON.stringify([
      { title: 'Example One', kind: 'example', text: 'First concrete example.' },
      { title: 'Example Two', kind: 'example', text: 'Second concrete example.' }
    ]);
  }
  if (prompt.includes('analytical reframing engine')) {
    return JSON.stringify({
      title: 'Inverted Claim',
      summary: 'Opposing takeaway.',
      body: 'The inverted perspective.',
      keyPoints: ['Point 1']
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
      merge: ids.length > 1 ? [{ cardIds: [ids[0], ids[1]], reason: 'They connect.' }] : []
    });
  }
  if (prompt.includes('Score each card')) {
    const ids = [...prompt.matchAll(/<card id="([^"]+)"/g)].map(m => m[1]);
    return JSON.stringify({
      low: 'Abstract',
      high: 'Concrete',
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
<div id="app"></div>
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
  const page = await browser.newPage({ viewport: { width: 960, height: 760 } });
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
  lensPresets: [{ id: 'reverse', label: 'Reverse', prompt: 'Produce the strongest opposing statement.' }],
};

(async () => {
  const browser = await chromium.launch();
  let { page, errs } = await openPage(browser);

  ok('sends ready on start', (await outs(page, 'ready')).length === 1);
  await sendHost(page, { type: 'load', text: emptyV2 });
  await sendHost(page, { type: 'config', config: defaultConfig });
  await page.waitForTimeout(60);
  ok('empty canvas shows empty state', await page.evaluate(() => Boolean(document.getElementById('empty'))));

  // Add two notes with file source chips
  const src1 = { type: 'file', uri: 'file:///ws/spec.md', range: { startLine: 1, endLine: 2 }, title: 'spec.md:2-3' };
  const src2 = { type: 'file', uri: 'file:///ws/spec.md', range: { startLine: 8, endLine: 9 }, title: 'spec.md:9-10' };
  await sendHost(page, { type: 'addNote', text: 'Cities grow faster than infrastructure.', src: src1 });
  await sendHost(page, { type: 'addNote', text: 'Remote work cuts commuting and emissions.', src: src2 });
  await page.waitForTimeout(300);

  ok(
    'addNote creates 2 abstracted v2 cards',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return d.cards.length === 2 && d.cards.every(c => c.title === 'Abstract Concept' && c.status === 'ready');
    })
  );

  // Zoom to summary & click source chip
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
  });
  await page.waitForTimeout(60);
  await page.evaluate(() => document.querySelector('a[data-open]')?.click());
  const opens = await outs(page, 'open');
  ok('clicking source chip asks host to open file range', opens.length === 1 && opens[0].src.range.startLine === 1);

  // Drag to merge -> compare intent -> provenance -> summary edit -> regenerate
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 0.75, PX: 40 - c.x * 0.75, PY: 80 - c.y * 0.75 });
  });
  await page.waitForTimeout(60);
  await dragCards(page, 0, 1);
  ok('merge sheet opens on drop', await page.evaluate(() => Boolean(document.getElementById('intent'))));
  await page.click('#intent [data-i="compare"]');
  await page.waitForTimeout(250);
  ok(
    'comparison card has tension chips + sentence provenance',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return (
        d.cards.length === 1 &&
        d.cards[0].kind === 'merged' &&
        document.querySelectorAll('.chips .tn').length > 0 &&
        document.querySelectorAll('.ss').length === 2
      );
    })
  );
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
  });
  await page.waitForTimeout(60);
  await page.click('.ss[data-k="1"]');
  ok('sentence tap reveals source attribution', await page.evaluate(() => Boolean(document.querySelector('.from'))));

  await page.click('[data-a="edit"]');
  await page.fill('.synta', 'Pinned by user.');
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(80);
  ok('summary edit sets summaryPinned', await page.evaluate(() => window.__SC__.getDoc().cards[0].summaryPinned === true));

  await page.click('[data-a="redo"]');
  await page.waitForTimeout(200);
  ok('regenerate overrides pinned summary', await page.evaluate(() => window.__SC__.getDoc().cards[0].summaryPinned === false));

  // Unfold (parts/logic/terms/examples), Reverse, SVG image
  for (const [mode, expectedDelta] of [['parts', 3], ['logic', 3], ['terms', 3], ['examples', 2]]) {
    const before = await page.evaluate(() => window.__SC__.getDoc().cards.length);
    await page.click('.card [data-a="unfold"]');
    await page.click(`.card [data-a="l:${mode}"]`);
    if (mode === 'parts') await page.click('.card [data-a="p3"]');
    await page.waitForTimeout(220);
    const after = await page.evaluate(() => window.__SC__.getDoc().cards.length);
    ok(`unfold ${mode} creates ${expectedDelta} linked cards`, after === before + expectedDelta);
  }

  await page.click('.card [data-a="reverse"]');
  await page.waitForTimeout(200);
  ok('reverse creates lens card', await page.evaluate(() => window.__SC__.getDoc().cards.some(c => c.kind === 'lens')));

  await page.click('.card [data-a="image"]');
  await page.waitForTimeout(200);
  ok('SVG thumbnail sanitized and rendered', await page.evaluate(() => /^data:image\/svg\+xml/.test(window.__SC__.getDoc().cards[0].svg || '')));

  // Organize themes -> zoom out collapses groups + overview -> undo arrangement
  await page.evaluate(() => window.__SC__.organize('themes'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__SC__.setView({ S: 0.3, PX: 200, PY: 200 }));
  await page.waitForTimeout(450);
  ok(
    'themes collapse into group nodes with overviews when zoomed out',
    await page.evaluate(() => {
      const d = window.__SC__.getDoc();
      return d.groups.length === 2 && window.__SC__.isGroupCollapsed() && d.groups.every(g => g.overview.length > 0);
    })
  );
  await page.evaluate(() => window.__SC__.organize('undo'));
  await page.waitForTimeout(100);
  ok('undo arrangement restores pre-theme state', await page.evaluate(() => window.__SC__.getDoc().groups.length === 0));

  // Persistence round-trip + zero echo + Originals after reload
  await page.waitForTimeout(550);
  const edits = await outs(page, 'edit');
  const saved = edits[edits.length - 1]?.text || '';
  const savedObj = JSON.parse(saved);
  ok('persists valid schemaVersion 2 JSON with integer coords', savedObj.schemaVersion === 2 && savedObj.cards.every(c => Number.isInteger(c.x) && Number.isInteger(c.y)));
  await page.close();

  ({ page, errs } = await openPage(browser));
  await sendHost(page, { type: 'config', config: defaultConfig });
  await sendHost(page, { type: 'load', text: saved });
  await page.waitForTimeout(600);
  ok('reload restores exact card count', await page.evaluate(n => window.__SC__.getDoc().cards.length === n, savedObj.cards.length));
  ok('reload emits zero echo edit messages', (await outs(page, 'edit')).length === 0);

  const mergedId = await page.evaluate(() => window.__SC__.getDoc().cards.find(c => c.parts.length === 2)?.id);
  await page.evaluate(id => window.__SC__.originals(id), mergedId);
  await page.waitForTimeout(100);
  ok(
    'Originals works after reloading .semcanvas v2',
    await page.evaluate(() => {
      const texts = window.__SC__.getDoc().cards.flatMap(c => c.parts.map(p => p.text));
      return texts.some(t => /Cities/.test(t)) && texts.some(t => /Remote/.test(t));
    })
  );
  await page.close();

  // Import Markdown + HTML sanitization + lazy abstraction + errors + v1 rejection
  ({ page, errs } = await openPage(browser));
  await sendHost(page, { type: 'config', config: defaultConfig });
  await sendHost(page, { type: 'load', text: '' });
  const md = '# Title\n\n## Alpha\n' + 'Alpha text sentence. '.repeat(8) + '\n\n## Beta\n' + 'Beta text sentence. '.repeat(8);
  await sendHost(page, { type: 'importText', text: md, name: 'doc', src: { type: 'url', uri: 'https://example.com/a', title: 'example.com' } });
  await page.waitForTimeout(100);
  ok('importText creates lazy section cards in one import group', await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    return d.cards.filter(c => c.lazy).length === 2 && d.groups.length === 1 && d.groups[0].kind === 'import';
  }));
  await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    window.__SC__.setView({ S: 1, PX: 40 - c.x, PY: 80 - c.y });
  });
  await page.waitForTimeout(500);
  ok('visible lazy card abstracts while keeping heading', await page.evaluate(() => {
    const c = window.__SC__.getDoc().cards[0];
    return c.lazy === false && c.title === 'Alpha' && c.summary === 'One-sentence abstraction.';
  }));

  await sendHost(page, {
    type: 'importText',
    text: '<html><head><title>Art</title></head><body><nav>menu</nav><article><h1>Art</h1><p>Intro paragraph long enough to remain.</p><h2>Sec A</h2><p>' + 'Content A. '.repeat(8) + '</p><script>alert(1)</script></article></body></html>',
    name: 'art',
    src: null,
  });
  await page.waitForTimeout(100);
  ok('HTML import strips nav and script tags', await page.evaluate(() => {
    const texts = window.__SC__.getDoc().cards.flatMap(c => c.parts.map(p => p.text)).join(' ');
    return texts.includes('Content A') && !/menu|alert/.test(texts);
  }));

  await page.evaluate(() => { window.__failCode = 'NoPermissions'; });
  await sendHost(page, { type: 'addNote', text: 'Failing note.', src: null });
  await page.waitForTimeout(200);
  ok('NoPermissions shows guidance toast and offline card', await page.evaluate(() => {
    const d = window.__SC__.getDoc();
    const toast = document.getElementById('toast')?.textContent || '';
    return /declined/.test(toast) && d.cards[d.cards.length - 1].status === 'offline';
  }));

  await sendHost(page, { type: 'load', text: '{"v":1,"cards":[]}' });
  await page.waitForTimeout(100);
  ok('legacy v1 file triggers unsupported schema warning toast', await page.evaluate(() =>
    /schemaVersion: 2/.test(document.getElementById('toast')?.textContent || '')
  ));

  ok('no uncaught page errors', errs.length === 0, errs.join(' | '));

  console.log(log.join('\n') + `\n\n${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
