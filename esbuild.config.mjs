import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const watch = process.argv.includes('--watch');
const outDir = path.resolve('dist');
fs.mkdirSync(outDir, { recursive: true });
const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));

function copyAssets() {
  const srcCss = path.resolve('src/webview/canvas.css');
  if (fs.existsSync(srcCss)) {
    fs.copyFileSync(srcCss, path.join(outDir, 'canvas.css'));
  }
  for (const asset of ['sc_logo.png', 'icon.png']) {
    const srcAsset = path.resolve('assets', asset);
    if (fs.existsSync(srcAsset)) {
      fs.copyFileSync(srcAsset, path.join(outDir, asset));
    }
  }
}

const cssPlugin = {
  name: 'copy-assets',
  setup(build) {
    build.onEnd(() => copyAssets());
  },
};

const hostConfig = {
  entryPoints: ['src/host/extension.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['vscode'],
  outfile: 'dist/extension.js',
  sourcemap: true,
};

const cliConfig = {
  entryPoints: ['src/cli/semcanvas.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  outfile: 'dist/cli.js',
  banner: { js: '#!/usr/bin/env node' },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  sourcemap: true,
};

const webviewConfig = {
  entryPoints: ['src/webview/main.tsx'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  outfile: 'dist/webview.js',
  sourcemap: true,
  jsx: 'automatic',
  jsxImportSource: 'preact',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [cssPlugin],
};

const testConfigs = [
  {
    entryPoints: ['test/unit.test.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    outfile: 'dist/test/unit.test.js',
    sourcemap: true,
  },
  {
    entryPoints: ['test/host.test.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['vscode'],
    outfile: 'dist/test/host.test.js',
    sourcemap: true,
  },
];

async function run() {
  if (watch) {
    const ctxs = await Promise.all([
      esbuild.context(hostConfig),
      esbuild.context(webviewConfig),
    ]);
    await Promise.all(ctxs.map(c => c.watch()));
    console.log('Watching host and webview builds...');
    return;
  }

  const builds = [esbuild.build(hostConfig), esbuild.build(cliConfig), esbuild.build(webviewConfig)];
  for (const tc of testConfigs) {
    if (fs.existsSync(tc.entryPoints[0])) {
      builds.push(esbuild.build(tc));
    }
  }
  await Promise.all(builds);
  copyAssets();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
