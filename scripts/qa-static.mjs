#!/usr/bin/env node
/**
 * Layer 1 Static & Policy QA Gate (`npm run qa:static`)
 *
 * Verifies:
 * 1. CSS custom property integrity across all 5 explicit themes in src/webview/canvas.css
 * 2. Manifest version parity across package.json, package-lock.json, server.json,
 *    src/web/sw.js, src/cli/semcanvas.ts, src/mcp/mcpServer.ts, src/web/index.html, and CHANGELOG.md
 * 3. Bundle size ceilings for compiled dist/ artifacts
 * 4. Zero forbidden unsafe DOM/JS sinks in src/
 * 5. Zero em-dash (U+2014) policy on new/public web, CLI, MCP, and skill surfaces
 * 6. Enterprise trust & agent discoverability static assets in src/web/ and dist/web/
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
const warnings = [];
const passes = [];

function pass(msg) {
  passes.push(msg);
}

function fail(msg) {
  errors.push(msg);
}

function warn(msg) {
  warnings.push(msg);
}

function walkFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, out);
    } else if (entry.isFile() && predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. CSS Custom Property Integrity across themes
// ---------------------------------------------------------------------------
function checkCssVariables() {
  const cssPath = path.join(ROOT, 'src/webview/canvas.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  const expectedThemes = ['midnight-slate', 'paper-light', 'warm-editorial', 'nord', 'high-contrast'];
  const coreThemeTokens = ['--bg', '--ink', '--mute', '--acc', '--card', '--line', '--dot', '--warn'];

  for (const themeId of expectedThemes) {
    const escaped = themeId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`:root\\[data-theme="${escaped}"\\]\\s*\\{([\\s\\S]*?)\\}`, 'm');
    const match = css.match(re);
    if (!match) {
      fail(`CSS themes: could not locate :root[data-theme="${themeId}"] block in src/webview/canvas.css`);
      continue;
    }
    for (const token of coreThemeTokens) {
      if (!new RegExp(`${token}\\s*:`).test(match[1])) {
        fail(`CSS themes: theme "${themeId}" is missing token "${token}" in src/webview/canvas.css`);
      }
    }
  }

  // Collect all declared custom properties in CSS and TSX
  const declared = new Set();
  for (const m of css.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
    declared.add(m[1]);
  }
  const srcFiles = walkFiles(path.join(ROOT, 'src'), f => f.endsWith('.tsx') || f.endsWith('.ts'));
  for (const tsFile of srcFiles) {
    const src = fs.readFileSync(tsFile, 'utf8');
    for (const m of src.matchAll(/['"](--[a-zA-Z0-9_-]+)['"]/g)) {
      declared.add(m[1]);
    }
  }

  // Verify var(--...) references without fallbacks resolve to declared tokens (ignoring --vscode-*)
  const undefinedRefs = [];
  const lines = css.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const m of line.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*([,)])/g)) {
      const token = m[1];
      const hasFallback = m[2] === ',';
      if (token.startsWith('--vscode-') || hasFallback) continue;
      if (!declared.has(token)) {
        undefinedRefs.push(`src/webview/canvas.css:${i + 1} (${token})`);
      }
    }
  }

  if (undefinedRefs.length > 0) {
    fail(`Undefined CSS custom properties: ${undefinedRefs.slice(0, 12).join(', ')}`);
  } else {
    pass(`CSS custom properties valid across all ${expectedThemes.length} explicit themes (${declared.size} tokens)`);
  }
}

// ---------------------------------------------------------------------------
// 2. Manifest Version Parity
// ---------------------------------------------------------------------------
function checkVersionParity() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const version = pkg.version;
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
    fail(`Invalid package.json version: "${version}"`);
    return;
  }

  const checks = [];

  const lockPath = path.join(ROOT, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    checks.push({ file: 'package-lock.json (version)', actual: lock.version });
    if (lock.packages && lock.packages['']) {
      checks.push({ file: 'package-lock.json (packages[""].version)', actual: lock.packages[''].version });
    }
  }

  const serverPath = path.join(ROOT, 'server.json');
  if (fs.existsSync(serverPath)) {
    const srv = JSON.parse(fs.readFileSync(serverPath, 'utf8'));
    checks.push({ file: 'server.json (version)', actual: srv.version });
    if (Array.isArray(srv.packages) && srv.packages[0]) {
      checks.push({ file: 'server.json (packages[0].version)', actual: srv.packages[0].version });
    }
  } else {
    fail('Missing server.json MCP registry manifest');
  }

  const swSrc = fs.readFileSync(path.join(ROOT, 'src/web/sw.js'), 'utf8');
  const swMatch = swSrc.match(/semcanvas-pwa-v([^'"]+)/);
  checks.push({ file: 'src/web/sw.js (CACHE_NAME)', actual: swMatch ? swMatch[1] : '<missing>' });

  const cliSrc = fs.readFileSync(path.join(ROOT, 'src/cli/semcanvas.ts'), 'utf8');
  const cliMatch = cliSrc.match(/typeof __APP_VERSION__ === 'string' \? __APP_VERSION__ : '([^']+)'/);
  checks.push({ file: 'src/cli/semcanvas.ts (fallback version)', actual: cliMatch ? cliMatch[1] : '<missing>' });

  const mcpSrc = fs.readFileSync(path.join(ROOT, 'src/mcp/mcpServer.ts'), 'utf8');
  const mcpMatch = mcpSrc.match(/typeof __APP_VERSION__ === 'string' \? __APP_VERSION__ : '([^']+)'/);
  checks.push({ file: 'src/mcp/mcpServer.ts (fallback version)', actual: mcpMatch ? mcpMatch[1] : '<missing>' });

  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/web/index.html'), 'utf8');
  const ldMatch = indexHtml.match(/"softwareVersion"\s*:\s*"([^"]+)"/);
  checks.push({ file: 'src/web/index.html (JSON-LD softwareVersion)', actual: ldMatch ? ldMatch[1] : '<missing>' });

  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  const clMatch = changelog.match(/^## \[([^\]]+)\]/m);
  checks.push({ file: 'CHANGELOG.md (top heading)', actual: clMatch ? clMatch[1] : '<missing>' });

  let mismatches = 0;
  for (const c of checks) {
    if (c.actual !== version) {
      mismatches += 1;
      fail(`Version mismatch in ${c.file}: expected "${version}", found "${c.actual}"`);
    }
  }

  if (mismatches === 0) {
    pass(`Manifest version parity verified across ${checks.length + 1} locations (v${version})`);
  }
}

// ---------------------------------------------------------------------------
// 3. Bundle Size Ceilings
// ---------------------------------------------------------------------------
function checkBundleBudgets() {
  const budgets = [
    { rel: 'dist/web/web.js', maxKb: 560 },
    { rel: 'dist/web/viewer.js', maxKb: 450 },
    { rel: 'dist/cli.js', maxKb: 220 },
    { rel: 'dist/extension.js', maxKb: 240 },
    { rel: 'dist/webview.js', maxKb: 900 },
  ];

  const report = [];
  let failed = false;
  for (const b of budgets) {
    const abs = path.join(ROOT, b.rel);
    if (!fs.existsSync(abs)) {
      fail(`Missing compiled bundle ${b.rel} (run "npm run build" before "npm run qa:static")`);
      failed = true;
      continue;
    }
    const bytes = fs.statSync(abs).size;
    const kb = Math.round((bytes / 1024) * 10) / 10;
    report.push(`${b.rel}=${kb}KB/${b.maxKb}KB`);
    if (kb > b.maxKb) {
      fail(`Bundle size budget exceeded for ${b.rel}: ${kb} KB > ${b.maxKb} KB`);
      failed = true;
    }
  }

  if (!failed) {
    pass(`Bundle size budgets OK (${report.join(', ')})`);
  }
}

// ---------------------------------------------------------------------------
// 4. Forbidden Unsafe DOM / JS Sink Scan
// ---------------------------------------------------------------------------
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

function checkUnsafeSinks() {
  const files = walkFiles(path.join(ROOT, 'src'), f => /\.(ts|tsx|js|mjs|cjs)$/.test(f));
  const patterns = [
    { name: 'innerHTML', re: /\.\s*innerHTML\b/ },
    { name: 'outerHTML', re: /\.\s*outerHTML\b/ },
    { name: 'document.write', re: /\bdocument\s*\.\s*write\s*\(/ },
    { name: 'eval()', re: /(?:^|[^\w.$])eval\s*\(/ },
    { name: 'new Function()', re: /\bnew\s+Function\s*\(/ },
  ];

  const hits = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const cleaned = stripComments(fs.readFileSync(file, 'utf8'));
    const lines = cleaned.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      for (const pat of patterns) {
        if (pat.re.test(lines[i])) {
          hits.push(`${rel}:${i + 1} (${pat.name})`);
        }
      }
    }
  }

  if (hits.length > 0) {
    fail(`Forbidden unsafe DOM/JS sinks detected: ${hits.join(', ')}`);
  } else {
    pass(`Zero forbidden unsafe DOM sinks across ${files.length} src files`);
  }
}

// ---------------------------------------------------------------------------
// 5. Em-Dash (U+2014) Guard on New/Public Trust, CLI, MCP & Skill Surfaces
// ---------------------------------------------------------------------------
function checkEmDashes() {
  const strictTargets = [
    path.join(ROOT, 'src/web/index.html'),
    path.join(ROOT, 'src/web/app/index.html'),
    path.join(ROOT, 'src/web/landing.js'),
    path.join(ROOT, 'src/web/pricing.html'),
    path.join(ROOT, 'src/web/privacy.html'),
    path.join(ROOT, 'src/web/llms.txt'),
    path.join(ROOT, 'src/web/schema-v2.json'),
    path.join(ROOT, 'src/mcp/mcpServer.ts'),
    path.join(ROOT, 'src/cli/semcanvas.ts'),
    path.join(ROOT, 'server.json'),
    ...walkFiles(path.join(ROOT, 'skills'), f => /\.(md|txt)$/.test(f)),
  ].filter(f => fs.existsSync(f));

  const hits = [];
  for (const file of strictTargets) {
    const rel = path.relative(ROOT, file);
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const col = lines[i].indexOf('\u2014');
      if (col >= 0) {
        hits.push(`${rel}:${i + 1}:${col + 1}`);
      }
    }
  }

  if (hits.length > 0) {
    fail(`Em-dash (U+2014) found in strict surface(s): ${hits.slice(0, 10).join(', ')}`);
  } else {
    pass(`Zero em-dashes across ${strictTargets.length} trust, CLI, MCP, and skill files`);
  }
}

// ---------------------------------------------------------------------------
// 6. Enterprise Trust & Agent Discoverability Static Assets
// ---------------------------------------------------------------------------
function checkEnterpriseTrustAssets() {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'src/web/index.html'), 'utf8');
  if (!/<h1\b/i.test(indexHtml) || !/privacy\.html/i.test(indexHtml) || !/href="\.\/app\/"/i.test(indexHtml)) {
    fail('src/web/index.html must include semantic landing <h1>, privacy.html link, and ./app/ workspace launch link');
  }
  const appIndexHtml = fs.readFileSync(path.join(ROOT, 'src/web/app/index.html'), 'utf8');
  const appInner = appIndexHtml.match(/<div id="app"[^>]*>([\s\S]*?)<\/div>\s*<script/i);
  if (!appInner || !/<h1\b/i.test(appInner[1]) || !/privacy\.html/i.test(appInner[1])) {
    fail('src/web/app/index.html must include pre-rendered semantic HTML with <h1> and privacy.html link inside <div id="app">');
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/web/manifest.webmanifest'), 'utf8'));
  if (manifest.start_url !== '/app/') {
    fail(`src/web/manifest.webmanifest start_url must be "/app/", found "${manifest.start_url}"`);
  }
  const ldJsonMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  if (!ldJsonMatch) {
    fail('src/web/index.html is missing JSON-LD SoftwareApplication schema');
  } else {
    try {
      const parsed = JSON.parse(ldJsonMatch[1]);
      if (parsed['@type'] !== 'SoftwareApplication') {
        fail(`src/web/index.html JSON-LD @type must be "SoftwareApplication", found "${parsed['@type']}"`);
      }
    } catch (err) {
      fail(`src/web/index.html JSON-LD is invalid JSON: ${err.message}`);
    }
  }

  const requiredAssets = [
    'src/web/app/index.html',
    'src/web/landing.js',
    'src/web/pricing.html',
    'src/web/privacy.html',
    'src/web/robots.txt',
    'src/web/sitemap.xml',
    'src/web/.well-known/security.txt',
    'src/web/llms.txt',
    'src/web/schema-v2.json',
    'src/web/img/showcase-canvas.webp',
    'src/web/img/showcase-quadrant.webp',
    'src/web/img/showcase-export.webp',
  ];
  for (const rel of requiredAssets) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) {
      fail(`Missing or empty static trust asset: ${rel}`);
    }
  }

  if (fs.existsSync(path.join(ROOT, 'dist/web'))) {
    for (const rel of [
      'index.html',
      'landing.js',
      'app/index.html',
      'pricing.html',
      'privacy.html',
      'robots.txt',
      'sitemap.xml',
      'llms.txt',
      'schema-v2.json',
      '.well-known/security.txt',
      'img/showcase-canvas.webp',
      'img/showcase-quadrant.webp',
      'img/showcase-export.webp',
    ]) {
      if (!fs.existsSync(path.join(ROOT, 'dist/web', rel))) {
        fail(`dist/web/${rel} was not copied by esbuild.config.mjs`);
      }
    }
  }

  if (errors.length === 0) {
    pass('Enterprise trust & discoverability static assets verified (landing index.html + JSON-LD, app/index.html, landing.js, pricing.html, privacy.html, showcase WebPs, robots.txt, sitemap.xml, security.txt, llms.txt, schema-v2.json)');
  }
}

checkCssVariables();
checkVersionParity();
checkBundleBudgets();
checkUnsafeSinks();
checkEmDashes();
checkEnterpriseTrustAssets();

console.log('\n=== Semantic Canvas: QA Static Gate ===');
for (const p of passes) console.log(`  PASS  ${p}`);
for (const w of warnings) console.warn(`  WARN  ${w}`);
for (const e of errors) console.error(`  FAIL  ${e}`);

if (errors.length > 0) {
  console.error(`\nQA Static Gate failed with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`\nQA Static Gate passed (${passes.length} checks).\n`);
