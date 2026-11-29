# Publishing Semantic Canvas to the VS Code Marketplace

Guide for both **automated CI/CD releases (recommended)** and manual local publishing of **Semantic Canvas** (`micstn.semantic-canvas`) to the Visual Studio Code Marketplace.

---

## 1. Automated CI/CD via GitHub Actions (Recommended)

Three workflows live under `.github/workflows/`:

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| **CI** (`.github/workflows/ci.yml`) | Push / PR to `main` | Runs `build`, `typecheck`, `test:unit`, `test:host`, Playwright `test:webview`, and packages a test `.vsix` artifact. |
| **Bump Version & Open Release PR** (`.github/workflows/bump-version.yml`) | Manual (`workflow_dispatch`) | Bumps `patch` / `minor` / `major` using built-in `npm version` (zero third-party actions), scaffolds `CHANGELOG.md`, verifies tests, and opens a `release/vX.Y.Z` Pull Request for review. |
| **Release to VS Code Marketplace** (`.github/workflows/release.yml`) | Tag push `v*.*.*` or manual (`workflow_dispatch`) | Runs the full test suite and packages the `.vsix`, then pauses at the `marketplace-release` GitHub Environment for maintainer approval before publishing to the VS Code Marketplace and creating the GitHub Release. |

### One-Time GitHub Setup

1. **Create the `marketplace-release` Approval Environment**:
   - Open your repo on GitHub → **Settings → Environments → New environment** → name it `marketplace-release`.
   - Enable **Required reviewers** and add your GitHub account (`micstn`) so every Marketplace publish waits for your explicit click on **Approve and deploy**.
   - *(Optional)* Under **Deployment branches and tags**, restrict deployments to `main` and `v*.*.*` tags.
2. **Enable GitHub Actions PR creation** *(needed for `bump-version.yml`)*:
   - **Settings → Actions → General → Workflow permissions** → check **Allow GitHub Actions to create and approve pull requests**.
3. **Configure Marketplace Authentication inside the `marketplace-release` Environment** *(choose one)*:
   - **Option A — Quick Setup (PAT Secret):**
     1. Create an Azure DevOps PAT at https://dev.azure.com → User Settings → **Personal access tokens** → **+ New Token** (Organization: **All accessible organizations**; Scopes: **Custom defined → Marketplace → Manage**).
     2. Add it as an **Environment secret** named `VSCE_PAT` inside `marketplace-release`.
   - **Option B — Tokenless OIDC (Azure Entra ID Federation, recommended for zero long-lived secrets):**
     1. Create an App Registration / Managed Identity in Microsoft Entra ID, link it to your VS Code Marketplace publisher (`micstn`), and add a **Federated credential** trusting GitHub Actions for `repo:micstn/semantic-canvas:environment:marketplace-release`.
     2. Add three **Environment variables** inside `marketplace-release`: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, and `AZURE_SUBSCRIPTION_ID`.
     3. When those three variables are present, `release.yml` automatically uses `azure/login@v2` + `vsce publish --azure-credential` (via GitHub OIDC `id-token: write`) instead of `VSCE_PAT`.

### Standard Release Flow

1. Run **Actions → Bump Version & Open Release PR** (or bump `package.json` + `CHANGELOG.md` locally).
2. Review the PR, verify **CI** is green, and merge into `main`.
3. Push the matching tag (e.g., `git tag v0.2.2 && git push origin v0.2.2`) or run **Actions → Release to VS Code Marketplace** (supports `dry_run: true` to test safely).
4. Once `Verify Suite & Build VSIX` completes, click **Review deployments → Approve and deploy** on `marketplace-release`.
5. The verified `.vsix` is published to the VS Code Marketplace and attached to the GitHub Release with release notes extracted from `CHANGELOG.md`.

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

Your extension page appears at:  
`https://marketplace.visualstudio.com/items?itemName=micstn.semantic-canvas`
