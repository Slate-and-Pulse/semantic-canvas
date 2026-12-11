# Project Agent Instructions — Semantic Canvas

## Modern Web Guidance (Mandatory for Webview UI)

When building, updating, or refactoring anything in `src/webview/` (HTML, CSS, DOM, accessibility, popovers/dialogs, layout, animation, or client-side JS):

1. **Always consult Google's `modern-web-guidance` skill first** (`npx -y modern-web-guidance@latest search "<query>"` → `retrieve "<id>"`) before implementing custom JS/CSS workarounds or adding dependencies.
2. **Browser Support Policy**: Semantic Canvas targets VS Code `^1.95.0` (Electron 32 / Chromium 128+).
   - **Baseline Widely Available** features and **Chromium 128+ Newly Available** features (e.g., `field-sizing: content`, Popover API, CSS Anchor Positioning, `color-mix()`, `:has()`, container queries, `@starting-style`) may be used natively with lightweight progressive enhancement rather than heavy polyfills or external libraries.
   - Keep the webview zero-dependency (beyond Preact) and CSP-safe (no `innerHTML` for untrusted content, no inline scripts, no `unsafe-eval`).
3. **IME & Accessibility**: Always guard custom `keydown` `Enter` submission/rename handlers with `if (e.isComposing || e.keyCode === 229) return;`.

## Engineering & Testing Conventions

- **Build & Test**: Run `npm test` (runs `esbuild`, `tsc --noEmit`, unit tests, host tests, and Playwright E2E webview tests).
- **Schema & Git Hygiene**: `.semcanvas` files are deterministic, git-friendly Schema v2 JSON (sorted card IDs, integer coordinates, stripped dangling edges).
- **Ubuntu CI Font Tolerance**: Keep UI layout assertions tolerant of Ubuntu DejaVu Sans font metrics (avoid brittle single-pixel width bounds or dynamic-height hover bars inside bottom-anchored popovers).
- **No Em Dashes**: Never use em dashes (`—`) in UI copy, tooltips, SVG diagrams, or documentation. Use plain hyphens (`-`), colons, parentheses, or separate sentences instead.
- **Shared Project Audits & Plans**: Store cross-chat audits, roadmaps, and design notes under `docs/audits/` (e.g. `docs/audits/audit_0.2.4.md`) rather than conversation-scoped artifact folders; check `docs/audits/` when starting work on a release.
- **Demo GIF Regeneration Policy**: Do not regenerate `assets/demos/*.gif` after incremental tweaks; only re-record GIFs when there are major visual updates or right before a release.
- **Local VS Code Reinstall on Version Finish**: Whenever finishing a version, package the new `.vsix` (`npm run package`, which outputs to `dist/vsix/`), uninstall the existing local VS Code extension (`code --uninstall-extension micstn.semantic-canvas`), and install the newly built `.vsix` (`code --install-extension dist/vsix/semantic-canvas-<version>.vsix --force`).
