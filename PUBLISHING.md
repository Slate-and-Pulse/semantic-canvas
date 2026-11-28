# Publishing Semantic Canvas to the VS Code Marketplace

Checklist for publishing **Semantic Canvas** (`micstn.semantic-canvas`) to the Visual Studio Code Marketplace.

---

## 1. One-Time Setup

1. **Create a VS Code Marketplace Publisher (`micstn`)**:
   - Sign in at https://marketplace.visualstudio.com/manage using a Microsoft / GitHub account.
   - Click **Create publisher** and set the **Publisher ID** to `micstn` (matching `"publisher": "micstn"` in `package.json`; if you choose a different ID, update `package.json` to match).
2. **Create an Azure DevOps Personal Access Token (PAT)**:
   - Open https://dev.azure.com → User Settings (top-right) → **Personal access tokens** → **+ New Token**.
   - Organization: **All accessible organizations**.
   - Scopes: **Custom defined** → **Marketplace** → check **Manage**.
   - Copy the generated token immediately.
3. **Log in with `vsce` locally**:
   ```bash
   cd /home/micstn/workspace/semantic_canvas
   mise exec -- npx @vscode/vsce login micstn
   ```
   Paste your PAT when prompted.

---

## 2. Before Your First Public Release

- [ ] **GitHub repository visibility**: Make https://github.com/micstn/semantic-canvas **Public** so Marketplace visitors can inspect source code, report issues, and view the PolyForm Shield 1.0.0 license.
- [ ] **Screenshots / GIFs (recommended)**: Capture 2–3 screenshots (zoomed canvas with groups/lenses, Ask & Debate thread, 2D Quadrant + Color Accents) and add them to `README.md` for a stronger Marketplace listing.
- [ ] **Verify tests & clean VSIX**:
  ```bash
  mise exec -- npm test
  mise exec -- npm run package
  ```
  Confirm `semantic-canvas-0.2.1.vsix` contains only the clean bundle (no `source_materials/`, no `test/`, no `*.map`).

---

## 3. Publish & Update Releases

Publish the current version in `package.json`:
```bash
mise exec -- npx @vscode/vsce publish
```

Or bump version + tag + publish in one step:
```bash
mise exec -- npx @vscode/vsce publish patch   # 0.2.0 -> 0.2.1
mise exec -- npx @vscode/vsce publish minor   # 0.2.0 -> 0.3.0
```

Your extension page will appear within a few minutes at:
`https://marketplace.visualstudio.com/items?itemName=micstn.semantic-canvas`
