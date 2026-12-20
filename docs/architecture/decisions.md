# Architecture Decisions — Serverless Compatibility (Vercel)

Date: 2026-12-20

## Context

Mockrithm deploys on Vercel Serverless Functions (Next.js 16 App Router with Turbopack). Two backend dependencies require explicit serverless compatibility handling:

1. **`msedge-tts`** (`app/api/meow/tts/route.ts`) — used for non-English/non-Arabic neural TTS via WebSocket connection to Microsoft Edge Read Aloud.
2. **`puppeteer`** (`app/api/resume/export/route.ts`) — used for server-side HTML-to-PDF resume rendering.

---

## Decisions

### 1. Externalize Native / Non-Bundled Packages in `next.config.ts`
- Added `"pdf-parse"`, `"msedge-tts"`, `"firebase-admin"`, and `"puppeteer"` to `serverExternalPackages` in `next.config.ts`.
- **Why**: Prevents Turbopack/Webpack from attempting to bundle binary assets, dynamic requires, or Node-only WebSocket/stream internals into edge/serverless chunks.

### 2. `msedge-tts` (TTS Route)
- **Status**: Compatible with Vercel Node.js Serverless Functions when listed in `serverExternalPackages`.
- **Failure Mode & Mitigation**: Microsoft's Edge TTS endpoint occasionally throttles or closes WebSockets from shared cloud datacenter IPs. `hooks/useSpeechQueue.ts` automatically catches `/api/meow/tts` non-2xx or playback errors and falls back to browser `window.speechSynthesis` (`speakSentenceFallback`) so interviews never stall.
- **Future Option**: If Edge TTS reliability degrades in production, route all languages through Groq TTS or a dedicated managed TTS provider.

### 3. `puppeteer` (Resume PDF Export)
- **Status**: Full `puppeteer` bundles a ~300 MB Chromium binary that exceeds Vercel Serverless Function size limits and is not available in standard AWS Lambda/Vercel runtimes without a serverless-compatible Chromium layer.
- **Current Mitigations**:
  - `puppeteer` is externalized via `serverExternalPackages` so `next build` succeeds cleanly.
  - `app/api/resume/export/route.ts` supports `format: "html"` to return compiled print-ready HTML without launching Chromium.
  - `package.json` already includes `jspdf` and `html2canvas` for client-side PDF generation.
- **Recommended Production Path**: Replace `puppeteer` with `puppeteer-core` + `@sparticuz/chromium` (for serverless PDF rendering) or standardize on client-side `jspdf` / browser print-to-PDF via `format: "html"`.
