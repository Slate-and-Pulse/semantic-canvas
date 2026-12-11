# Semantic Canvas - Development & Reinstall Guide

Quick reference for building, testing, and reinstalling **Semantic Canvas** (VS Code extension, standalone web app / PWA, and CLI harness).

> **Node version:** This repo pins Node 22 via `.mise.toml`. Prefix `npm` commands with `mise exec --` if Node 22 is not already active in your shell.

---

## 1. Reinstall the Latest Build in Your Local VS Code

Whenever a new version is ready, package the `.vsix`, uninstall any prior build, and install the newly packaged `.vsix`:

```bash
cd /home/micstn/workspace/semantic_canvas
mise exec -- npm run package
code --uninstall-extension micstn.semantic-canvas
code --install-extension dist/vsix/semantic-canvas-0.3.0.vsix --force
```

Then reload VS Code so it picks up the updated extension:

1. Press **`Ctrl+Shift+P`** (or **`⌘⇧P`** on macOS).
2. Run **`Developer: Reload Window`**.

### Alternative (VS Code UI - no CLI needed)
1. Open the **Extensions** view (`Ctrl+Shift+X` / `⌘⇧X`).
2. Click **`⋯`** at the top-right of the Extensions pane → **`Install from VSIX…`**.
3. Pick `/home/micstn/workspace/semantic_canvas/dist/vsix/semantic-canvas-0.3.0.vsix` and reload VS Code.

---

## 2. Fast Live Dev Loop (No Reinstall Needed)

When iterating on code, you do **not** need to package or reinstall a `.vsix` on every change:

1. Open `/home/micstn/workspace/semantic_canvas` in VS Code.
2. Press **`F5`** - runs the build/watch task from `.vscode/tasks.json` and launches an **Extension Development Host** window.
3. Make edits in `src/`.
4. In the Extension Development Host window, press **`Ctrl+R`** (or **`Developer: Reload Window`**) to pick up your changes immediately.

---

## 3. How to Test Inside VS Code & Locally on Web

1. **Open a canvas in VS Code:**
   - Run **`Ctrl+Shift+P` → `Semantic Canvas: New Canvas`**, or open any `.semcanvas` file.
2. **Try the built-in starter demos & Visual Guide:**
   - On an empty canvas, click **`Show demo…`** (or **`?` → Demos…**) to load **Opening a Neighborhood Bakery**, **Designing an Online Store App**, or **Launching a New Beverage in Retail Stores**.
   - Click **`Visual Guide`** on the empty canvas (or **`?` → Visual Guide**) to inspect the 7 schematic diagrams inside the app.
3. **Pick your AI engine (Copilot, API key, Ollama, or Demo):**
   - Click the **AI status pill** in the top toolbar (`Demo AI`, `Copilot`, `Gemini`, or `Select AI`), or open **`⋯` → AI Engine**.
   - Pick GitHub Copilot, configure a personal API key / Ollama server, or choose **Demo Mode (Offline)** to test deterministically offline.
4. **Test the standalone Web App (`semcanvas.com`) locally:**
   - Run `mise exec -- npm run build:web` to emit `dist/web/`.
   - Serve `dist/web/` locally (e.g., `npx serve dist/web` or via Playwright `npm run test:web`). Localhost automatically unregisters the production service worker so builds always load fresh.
5. **Inspect webview logs / CSS if debugging:**
   - Run **`Ctrl+Shift+P` → `Developer: Open Webview Developer Tools`** while a `.semcanvas` tab is focused.
   - Extension host logs appear in the **Output** panel (`Ctrl+Shift+U`, channel **Semantic Canvas**) or the **Debug Console** under `F5`.

---

## 4. Build, Test & Packaging Commands

| Task | Command |
| --- | --- |
| Install dependencies | `mise exec -- npm install` |
| Build extension, webview & CLI bundles | `mise exec -- npm run build` |
| Build standalone web app / PWA (`dist/web/`) | `mise exec -- npm run build:web` |
| Watch mode (auto-rebuild on save) | `mise exec -- npm run watch` |
| Strict TypeScript check | `mise exec -- npm run typecheck` |
| Unit tests (schema, parsers, history, layout, CLI, HTML export) | `mise exec -- npm run test:unit` |
| Extension host integration tests | `mise exec -- npm run test:host` |
| Headless Chromium Playwright webview tests | `mise exec -- npm run test:webview` |
| Headless Chromium Playwright web app tests | `mise exec -- npm run test:web` |
| **Run full test suite (all of the above)** | `mise exec -- npm test` |
| **Build distributable `.vsix` package (`dist/vsix/`)** | `mise exec -- npm run package` |
| **Test CLI harness directly** | `mise exec -- node dist/cli.js --help` |
