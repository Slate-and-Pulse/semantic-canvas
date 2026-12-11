# Publishing Semantic Canvas to the VS Code Marketplace

Guide for both **automated CI/CD releases (recommended)** and manual local publishing of **Semantic Canvas** (`micstn.semantic-canvas`) to the Visual Studio Code Marketplace.

---

## 1. Automated CI/CD via GitHub Actions (Recommended)

Four workflows live under `.github/workflows/`:

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| **CI** (`.github/workflows/ci.yml`) | Push / PR to `main` | Runs `build`, `typecheck`, `test:unit`, `test:host`, Playwright `test:webview`, Playwright `test:web`, and packages a test `.vsix` artifact. |
| **Deploy Standalone Web App (GitHub Pages)** (`.github/workflows/pages.yml`) | Push to `main` or manual (`workflow_dispatch`) | Runs `npm run build:web` (emitting `dist/web/` with `CNAME` = `semcanvas.com`) and publishes the installable PWA to GitHub Pages. |
| **Bump Version & Open Release PR** (`.github/workflows/bump-version.yml`) | Manual (`workflow_dispatch`) | Bumps `patch` / `minor` / `major` using built-in `npm version` (zero third-party actions), scaffolds `CHANGELOG.md`, verifies tests, and opens a `release/vX.Y.Z` Pull Request for review. |
| **Release to VS Code Marketplace** (`.github/workflows/release.yml`) | Push to `main` (new version), tag `v*.*.*`, or manual (`workflow_dispatch`) | Detects when `package.json` introduces an untagged version on `main`, runs the full test suite and packages the `.vsix`, publishes to the VS Code Marketplace & Open VSX, and creates the `vX.Y.Z` tag & GitHub Release. |

### One-Time GitHub Setup

1. **Create the `marketplace-release` Environment**:
   - Open your repo on GitHub → **Settings → Environments → New environment** → name it `marketplace-release`.
   - *(Optional)* Enable **Required reviewers** (`micstn`) if you want a manual **Approve and deploy** click; leave it unchecked for fully automatic publish immediately upon merging a version PR into `main`.
   - *(Optional)* Under **Deployment branches and tags**, restrict deployments to `main` and `v*.*.*` tags.
2. **Protect `main` with Required CI Checks** *(recommended for PR-based workflow)*:
   - **Settings → Rules → Rulesets → New branch ruleset** targeting `main`.
   - Enable **Require a pull request before merging** and **Require status checks to pass** → add `Build, Typecheck, Test & Package`.
3. **Enable GitHub Actions PR creation** *(only needed if using `bump-version.yml`)*:
   - **Settings → Actions → General → Workflow permissions** → check **Allow GitHub Actions to create and approve pull requests**.
4. **Configure Marketplace Authentication inside the `marketplace-release` Environment** *(choose one)*:
   - **Option A — Quick Setup (PAT Secret):**
     1. Create an Azure DevOps PAT at https://dev.azure.com → User Settings → **Personal access tokens** → **+ New Token** (Organization: **All accessible organizations**; Scopes: **Custom defined → Marketplace → Manage**).
     2. Add it as an **Environment secret** named `VSCE_PAT` inside `marketplace-release`.
   - **Option B — Tokenless OIDC (Azure Entra ID Federation, recommended for zero long-lived secrets):**
     1. Create an App Registration / Managed Identity in Microsoft Entra ID, link it to your VS Code Marketplace publisher (`micstn`), and add a **Federated credential** trusting GitHub Actions for `repo:micstn/semantic-canvas:environment:marketplace-release`.
     2. Add three **Environment variables** inside `marketplace-release`: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, and `AZURE_SUBSCRIPTION_ID`.
     3. When those three variables are present, `release.yml` automatically uses `azure/login@v2` + `vsce publish --azure-credential` (via GitHub OIDC `id-token: write`) instead of `VSCE_PAT`.

5. **Configure Open VSX Registry Publishing *(recommended — unlocks Cursor, Windsurf, Antigravity, VSCodium, Positron, Kiro)*:**
   - Sign in at https://open-vsx.org with GitHub, accept the Publisher Agreement, and claim the `micstn` namespace (`npx ovsx create-namespace micstn -p <TOKEN>` once).
   - Generate an Access Token under **Settings → Access Tokens** on Open VSX.
   - Add it as an **Environment secret** named `OVSX_PAT` inside `marketplace-release`.
   - When `OVSX_PAT` is present, `release.yml` publishes the exact same verified `.vsix` to Open VSX right after VS Code Marketplace. (If omitted, Open VSX is skipped with a notice without failing the release.)

### Standard Release Flow (PR → Merge → Auto-Release)

1. Develop on a feature/version branch (e.g. `release/v0.2.3`), bump `package.json` / `package-lock.json` and update `CHANGELOG.md` (or run **Actions → Bump Version & Open Release PR**).
2. Open a Pull Request into `main` and verify the **CI** check passes.
3. Merge the PR into `main`.
4. **Release to VS Code Marketplace** triggers automatically because `vX.Y.Z` is not tagged yet, re-verifies the build/tests, packages the `.vsix`, publishes to the VS Code Marketplace, and creates the `vX.Y.Z` tag + GitHub Release with release notes extracted from `CHANGELOG.md`. *(Merges to `main` that do not bump `package.json` skip publishing automatically.)*

---

## 2. Manual Local Publishing (Fallback)

1. Verify tests and clean VSIX locally:
   ```bash
   mise exec -- npm test
   mise exec -- npm run package
   ```
2. Log in once with `vsce` and publish:
   ```bash
   mise exec -- npx @vscode/vsce login micstn
   mise exec -- npx @vscode/vsce publish
   ```
3. *(Optional)* Publish the same `.vsix` to Open VSX:
   ```bash
   mise exec -- npx -y ovsx publish dist/vsix/semantic-canvas-<version>.vsix -p "$OVSX_PAT"
   ```

Your extension pages & web app appear at:
- Standalone Web App / PWA: `https://semcanvas.com` *(configure GitHub Repo → **Settings → Pages → Source: GitHub Actions**, and point `semcanvas.com` apex DNS `A` records to GitHub Pages IPs `185.199.108.153`–`185.199.111.153` + enable **Enforce HTTPS**)*
- VS Code Marketplace: `https://marketplace.visualstudio.com/items?itemName=micstn.semantic-canvas`
- Open VSX Registry: `https://open-vsx.org/extension/micstn/semantic-canvas`
