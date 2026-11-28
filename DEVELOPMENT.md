# Semantic Canvas — Development & Reinstall Guide

Quick reference for building, testing, and reinstalling **Semantic Canvas** in VS Code.

> **Node version**: This repo pins Node 22 via `.mise.toml`. Prefix `npm` commands with `mise exec --` if Node 22 is not already active in your shell.

---

## 1. Reinstall the Latest Build in Your Regular VS Code

Whenever a new build is ready, rebuild the `.vsix` package and reinstall it with `--force`:

```bash
cd /home/micstn/workspace/semantic_canvas
mise exec -- npm run package
code --install-extension semantic-canvas-0.2.0.vsix --force
```

Then reload VS Code so it picks up the updated extension:

1. Press **`Ctrl+Shift+P`** (or `Cmd+Shift+P` on macOS).
2. Run **`Developer: Reload Window`**.

### Alternative (VS Code UI — no CLI needed)
1. Open the **Extensions** view (`Ctrl+Shift+X`).
2. Click the **`⋯`** menu at the top-right of the Extensions pane → **`Install from VSIX…`**.
3. Pick `/home/micstn/workspace/semantic_canvas/semantic-canvas-0.2.0.vsix`.
4. Click **Reload Now** (or run **`Developer: Reload Window`**).

---

## 2. Fast Live Dev Loop (No Reinstall Needed)

When iterating on code, you do **not** need to package or reinstall a `.vsix` on every change:

1. Open `/home/micstn/workspace/semantic_canvas` in VS Code.
2. Press **`F5`** — this runs the build/watch task from `.vscode/tasks.json` and opens an **Extension Development Host** window with your local build loaded.
3. Make edits in `src/`.
4. In the Extension Development Host window, press **`Ctrl+R`** (or **`Ctrl+Shift+P` → `Developer: Reload Window`**) to pick up your changes immediately.

---

## 3. How to Test Inside VS Code

1. **Open a canvas**:
   - Run **`Ctrl+Shift+P` → `Semantic Canvas: New Canvas`**, or create/open any file ending in `.semcanvas`.
2. **Try the built-in starter demos**:
   - On an empty canvas, click **`Show demo…`** (or press **`?` → `Show demo…`** anytime) to load either the **Conceptual Problem** or **Task Backlog** workspace.
3. **Pick your AI engine (Copilot or offline Demo mode)**:
   - Click the gear icon (**⚙**) in the canvas top bar → **Select language model…**, or run **`Ctrl+Shift+P` → `Semantic Canvas: Select Language Model`**.
   - Pick any available VS Code Language Model (e.g. GitHub Copilot) or **Demo / Offline Mock** to test every feature deterministically offline.
4. **Inspect webview logs / CSS if debugging**:
   - Run **`Ctrl+Shift+P` → `Developer: Open Webview Developer Tools`** while a `.semcanvas` tab is focused.
   - Extension host logs appear in the **Output** panel (`Ctrl+Shift+U`) or the **Debug Console** when launched with `F5`.

---

## 4. Build, Test & Packaging Commands

| Task | Command |
| --- | --- |
| Install dependencies | `mise exec -- npm install` |
| Build extension + webview bundles | `mise exec -- npm run build` |
| Watch mode (auto-rebuild on save) | `mise exec -- npm run watch` |
| Strict TypeScript check | `mise exec -- npm run typecheck` |
| Unit tests (schema, parsers, history, layout) | `mise exec -- npm run test:unit` |
| Extension host integration tests | `mise exec -- npm run test:host` |
| Headless Chromium Playwright UI tests | `mise exec -- npm run test:webview` |
| **Run full test suite (all of the above)** | `mise exec -- npm test` |
| **Build distributable `.vsix` package** | `mise exec -- npm run package` |
| **Build + reinstall in VS Code** | `mise exec -- npm run package && code --install-extension semantic-canvas-0.2.0.vsix --force` |

---

## 5. Project Structure

- `src/shared/` — Schema v2 (`schema.ts`), non-destructive history (`history.ts`), XML-delimited prompts (`prompts.ts`), strict JSON parsers (`parsers.ts`), SVG sanitizer (`svg.ts`), offline Demo provider (`demoProvider.ts`), and webview/host protocol (`protocol.ts`).
- `src/host/` — VS Code extension entrypoint (`extension.ts`), custom `.semcanvas` editor (`editor.ts`), `vscode.lm` request queue (`lm.ts`), file/URL importers (`import.ts`), and Markdown/JSON exporters (`export.ts`).
- `src/webview/` — Preact canvas app (`App.tsx`), spatial layout & Bézier geometry (`layout.ts`), starter demos (`demos.ts`), theme-aware CSS (`canvas.css`), and modular UI components (`components/`).
- `test/` — Node unit tests (`unit.test.ts`), host tests (`host.test.ts`), and Playwright webview suite (`webview.test.mjs`).
- `assets/` — Transparent optical-blue PNG icons copied into `dist/` during build.
