import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const watch = process.argv.includes('--watch');
const webOnly = process.argv.includes('--web-only');
const outDir = path.resolve('dist');
const webOutDir = path.join(outDir, 'web');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(webOutDir, { recursive: true });
const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));

function copyAssets() {
  const srcCss = path.resolve('src/webview/canvas.css');
  if (fs.existsSync(srcCss)) {
    fs.copyFileSync(srcCss, path.join(outDir, 'canvas.css'));
    fs.copyFileSync(srcCss, path.join(webOutDir, 'canvas.css'));
  }
  for (const asset of ['sc_logo.png', 'icon.png']) {
    const srcAsset = path.resolve('assets', asset);
    if (fs.existsSync(srcAsset)) {
      fs.copyFileSync(srcAsset, path.join(outDir, asset));
      fs.copyFileSync(srcAsset, path.join(webOutDir, asset));
    }
  }
  // Copy compiled viewer bundle into dist/web/ so the web app can export Interactive HTML offline
  const builtViewer = path.join(outDir, 'viewer.js');
  if (fs.existsSync(builtViewer)) {
    fs.copyFileSync(builtViewer, path.join(webOutDir, 'viewer.js'));
  }
  // Copy static PWA shell, landing page & enterprise trust/discovery files into dist/web/
  for (const webFile of [
    'index.html',
    'landing.js',
    'app/index.html',
    'pricing.html',
    'manifest.webmanifest',
    'sw.js',
    'privacy.html',
    'robots.txt',
    'sitemap.xml',
    'llms.txt',
    'schema-v2.json',
  ]) {
    const srcWeb = path.resolve('src/web', webFile);
    if (fs.existsSync(srcWeb)) {
      let contents = fs.readFileSync(srcWeb, 'utf8');
      const v = encodeURIComponent(pkg.version);
      if (webFile === 'sw.js') {
        contents = contents.replace(/semcanvas-pwa-v[^'"]+/g, `semcanvas-pwa-v${pkg.version}`);
      } else if (webFile === 'index.html') {
        contents = contents
          .replace(/src="\.\/landing\.js(?:\?v=[^"]*)?"/, `src="./landing.js?v=${v}"`)
          .replace(
            /href="\.\/manifest\.webmanifest(?:\?v=[^"]*)?"/,
            `href="./manifest.webmanifest?v=${v}"`
          );
      } else if (webFile === 'app/index.html') {
        contents = contents
          .replace(/href="\.\.\/canvas\.css(?:\?v=[^"]*)?"/, `href="../canvas.css?v=${v}"`)
          .replace(/src="\.\.\/web\.js(?:\?v=[^"]*)?"/, `src="../web.js?v=${v}"`)
          .replace(
            /href="\.\.\/manifest\.webmanifest(?:\?v=[^"]*)?"/,
            `href="../manifest.webmanifest?v=${v}"`
          );
      }
      const destWeb = path.join(webOutDir, webFile);
      fs.mkdirSync(path.dirname(destWeb), { recursive: true });
      fs.writeFileSync(destWeb, contents, 'utf8');
    }
  }
  const srcSecurityTxt = path.resolve('src/web/.well-known/security.txt');
  if (fs.existsSync(srcSecurityTxt)) {
    const wellKnownOut = path.join(webOutDir, '.well-known');
    fs.mkdirSync(wellKnownOut, { recursive: true });
    fs.copyFileSync(srcSecurityTxt, path.join(wellKnownOut, 'security.txt'));
  }
  const srcWebImgDir = path.resolve('src/web/img');
  if (fs.existsSync(srcWebImgDir)) {
    const webImgOut = path.join(webOutDir, 'img');
    fs.mkdirSync(webImgOut, { recursive: true });
    for (const imgFile of fs.readdirSync(srcWebImgDir)) {
      const srcImg = path.join(srcWebImgDir, imgFile);
      if (fs.statSync(srcImg).isFile()) {
        fs.copyFileSync(srcImg, path.join(webImgOut, imgFile));
      }
    }
  }
  if (webOnly) {
    const webMap = path.join(webOutDir, 'web.js.map');
    if (fs.existsSync(webMap)) fs.unlinkSync(webMap);
  }
  // Emit GitHub Pages custom domain CNAME for semcanvas.com + .nojekyll
  fs.writeFileSync(path.join(webOutDir, 'CNAME'), 'semcanvas.com\n', 'utf8');
  fs.writeFileSync(path.join(webOutDir, '.nojekyll'), '', 'utf8');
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

const viewerConfig = {
  entryPoints: ['src/web/viewerMain.tsx'],
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  outfile: 'dist/viewer.js',
  jsx: 'automatic',
  jsxImportSource: 'preact',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
};

const webAppConfig = {
  entryPoints: ['src/web/webMain.tsx'],
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  outfile: 'dist/web/web.js',
  sourcemap: !webOnly,
  jsx: 'automatic',
  jsxImportSource: 'preact',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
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
      esbuild.context(viewerConfig),
      esbuild.context(webAppConfig),
    ]);
    await Promise.all(ctxs.map(c => c.watch()));
    console.log('Watching host, webview, viewer, and web app builds...');
    return;
  }

  if (webOnly) {
    await Promise.all([esbuild.build(viewerConfig), esbuild.build(webAppConfig)]);
    copyAssets();
    return;
  }

  const builds = [
    esbuild.build(hostConfig),
    esbuild.build(cliConfig),
    esbuild.build(webviewConfig),
    esbuild.build(viewerConfig),
    esbuild.build(webAppConfig),
  ];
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
