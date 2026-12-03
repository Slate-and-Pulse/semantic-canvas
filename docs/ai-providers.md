# AI Providers & Privacy Setup

Semantic Canvas has **zero backend servers and zero tracking**. Every AI request goes directly from your editor or browser to the provider you choose - or stays 100% offline in **Demo AI** mode.

---

## Quick Comparison

| Provider | Best For | Where It Works | Cost / Requirement |
| --- | --- | --- | --- |
| **GitHub Copilot (VS Code LM API)** | Zero-setup IDE use with no API keys | VS Code | Copilot Free or paid plan |
| **Google Gemini** | Easiest free live AI in the browser or Open VSX IDEs | Web (`semcanvas.com`), VS Code, Cursor, Antigravity | Free personal API key via Google AI Studio (no credit card) |
| **OpenRouter** | One key for Claude, GPT, Gemini, DeepSeek & free models | Web & VS Code / Open VSX | OpenRouter account (supports 1-click PKCE sign-in on Web + `openrouter/free`) |
| **OpenAI / Anthropic** | Using your existing direct API key | Web & VS Code / Open VSX | Your own OpenAI or Anthropic API key |
| **Local Ollama / LM Studio** | 100% private, offline local models | Web & VS Code / Open VSX | Local server (e.g. `http://localhost:11434/v1`) |
| **Demo AI (Offline)** | Instant offline testing with zero keys | Everywhere | Built-in, free, no internet required |

---

## Setting Up Each Provider

### 1. GitHub Copilot in VS Code (Recommended for VS Code Users)
1. Sign in to GitHub Copilot in VS Code (including **GitHub Copilot Free**).
2. Click the **AI status pill** in the top toolbar (or run **`Semantic Canvas: Select Language Model`**).
3. Leave `semanticCanvas.provider` on `"auto"` (default) - Semantic Canvas automatically picks a strong reasoning model for syntheses/debates and a fast model for titles/layouts.

### 2. Google Gemini Free Tier (Easiest for `semcanvas.com` & Open VSX IDEs)
1. Create a free personal key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Click the **AI status pill** in the top toolbar (or **`⋯` → Connect AI / API keys…** on Web; **`Semantic Canvas: Configure AI Provider / API Key / Ollama`** in VS Code).
3. Pick **Google Gemini**, paste your key, and save.

### 3. OpenAI, Anthropic, or OpenRouter
- Open the AI setup modal (Web) or run **`Semantic Canvas: Configure AI Provider / API Key / Ollama`** (VS Code).
- Pick your provider, enter your API key, and optionally override the **Main AI model** (`semanticCanvas.modelFamily`) and **Fast model** (`semanticCanvas.fastModelFamily`).
- **OpenRouter tip:** On [semcanvas.com](https://semcanvas.com), click **Sign in with OpenRouter ↗** to connect automatically via PKCE without copying keys manually - or set the model to `openrouter/free` to test free-tier models.

### 4. Local Ollama or LM Studio (100% Local AI)
1. Start Ollama locally (default URL: `http://localhost:11434/v1`) or LM Studio (`http://localhost:1234/v1`), and ensure at least one model is pulled (e.g., `ollama pull llama3.2` or `qwen2.5`).
2. Select **Ollama / Local** (`openai-compatible`), set the server URL, and specify your model name.
3. **Important when using Ollama from the Web App (`semcanvas.com`):** Browsers enforce CORS on `localhost` requests. Start Ollama with `OLLAMA_ORIGINS` allowed:
   ```bash
   # macOS / Linux
   OLLAMA_ORIGINS="https://semcanvas.com" ollama serve

   # Or allow any local/web origin during personal use:
   OLLAMA_ORIGINS="*" ollama serve
   ```
   *(On Windows PowerShell: `$env:OLLAMA_ORIGINS="https://semcanvas.com"; ollama serve`.)*

### 5. Offline Demo Mode
- Select **Demo (Offline)** in the AI setup modal on Web, or run **`Semantic Canvas: Select Language Model` → Demo Mode (Offline)** in VS Code (setting `"semanticCanvas.provider": "demo"`).
- Every feature (Zoom abstractions, Lenses, Unfold, 2D Quadrants, Ask & Debate, Synthesize) runs deterministically offline with sample responses.

---

## Privacy & Key Storage Guarantees

- **No Semantic Canvas servers:** Your cards, boards, and API keys are never sent to any Semantic Canvas backend.
- **Secure local key storage:**
  - In VS Code, API keys are stored in **VS Code `SecretStorage`** (OS keychain) - never written into `settings.json` or `.semcanvas` files.
  - On [semcanvas.com](https://semcanvas.com), keys are stored locally in your browser's storage on your device only.
- **Prompt injection & XSS hardening:** Imported web/file content is strictly separated from system instructions, and all Markdown & SVG output is rendered without `innerHTML` under a strict Content Security Policy.

---

## Troubleshooting

- **"No AI model connected / available":** Click the **Connect AI** / **Select model** button directly on the toast (or click the AI status pill in the top bar) to pick Copilot, add a key, or switch to Demo mode.
- **Ollama request fails in browser:** Confirm Ollama is running on `http://localhost:11434/v1` and started with `OLLAMA_ORIGINS="https://semcanvas.com"` (or `"*"`).
- **Slow or queued requests:** Click the live **Queue pill** in the top bar to inspect or cancel individual AI jobs, or raise `semanticCanvas.maxConcurrentRequests` (`1–8`, default `2`) in VS Code settings.
- **Model returns malformed output:** Click the card's **Refresh (`↻`)** button or retry once; smaller local models work best when paired with a concise **Canvas Goal**.
