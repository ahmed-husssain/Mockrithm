<div align="center">

# Mockrithm — AI Mock Interview Simulator, Voice Telemetry & ATS Resume Builder

[![Website](https://img.shields.io/badge/Website-mockrithm.me-06b6d4?style=for-the-badge&logo=vercel&logoColor=white)](https://mockrithm.me)
[![Docs](https://img.shields.io/badge/Docs-docs.mockrithm.me-6366f1?style=for-the-badge&logo=gitbook&logoColor=white)](https://docs.mockrithm.me)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-20232a?style=for-the-badge&logo=react&logoColor=61dafb)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0f172a?style=for-the-badge&logo=tailwind-css&logoColor=38bdf8)](https://tailwindcss.com/)

**Enterprise-grade AI interview coaching, real-time speech & STAR telemetry, live Monaco coding sandboxes, and an AI-powered ATS resume checker & builder.**

🌐 **[Live Platform](https://mockrithm.me)** · 📖 **[Documentation](https://docs.mockrithm.me)** · 🎮 **[Practice Games](https://games.mockrithm.me)** · 📄 **[Resume Workspace](https://resume.mockrithm.me)**

</div>

---

## 🎬 Product Overview & Demo

[![Watch the Mockrithm Launch Video](./brag-output/brag.jpg)](./brag-output/brag.mp4)

> 📹 **[Watch the 20s Launch Video (1080p 60fps)](./brag-output/brag.mp4)**: Experience real-time conversational AI voice telemetry, live code execution, and interview readiness analytics in action.

---

> **Note:** This is a commercial product. The source code, prompts, assets, and design systems are proprietary and protected under copyright law.

---

## ✨ Key Features & Capabilities

### 🎙️ AI Voice Mock Interviews & Speech Telemetry
- **Conversational Mock Interviews (`/interview`, `/user/take-interview`)**: Real-time voice interview sessions powered by speech-to-text (`/api/meow/stt`) and Microsoft Edge Neural TTS (`msedge-tts`).
- **STAR Framework Grading & Speech Analytics (`/api/interview/analyze-star`)**: Automated evaluation of Situation, Task, Action, and Result structure alongside words-per-minute (WPM) pacing and filler-word detection.
- **Live Technical Coding Sandbox**: Integrated **Monaco Editor** (`@monaco-editor/react`) for hands-on technical coding rounds inside the interview room.

### 📄 AI Resume Parser, ATS Checker & Builder
- **PDF Resume Extraction (`/api/resume/upload`)**: Server-side PDF parsing with `pdf-parse` and a Node `DOMMatrix` polyfill, mapped into a strict Zod schema via Google Gemini (`@ai-sdk/google`).
- **ATS Compatibility Scoring (`/api/resume/score`)**: Evaluates resume JSON against target job descriptions to surface missing keywords, strengths, and actionable fixes.
- **AI Autofix & PDF Export (`/api/resume/autofix`, `/api/resume/improve-summary`, `/api/resume/export`)**: One-click AI summary/keyword optimization, multi-template builder, and clean PDF export (`puppeteer` / `jspdf`).

### 🤖 Meow AI Assistant, Practice Games & Admin Suite
- **Meow AI Assistant (`/api/meow/*`)**: Integrated chat, STT, TTS, rate-limit tracking, and status endpoints.
- **Interactive Learning Games (`/games`)**: Gamified technical preparation modules served on `games.mockrithm.me`.
- **Admin Console (`/admin`)**: User management, interview & feedback moderation, multi-key API management (`/api/admin/keys`), Stripe payment configuration, and dynamic maintenance mode (`/api/maintenance`).
- **Built-in Fumadocs Portal (`/documentation`)**: Developer and user documentation powered by `fumadocs-core`, `fumadocs-mdx`, and `fumadocs-ui` from `content/docs/`.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & UI** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Radix UI, Recharts |
| **Animations & 3D** | Framer Motion, GSAP, Lenis, Three.js, OGL |
| **Auth & Routing** | Clerk (`@clerk/nextjs`), `proxy.ts` (maintenance mode, protected routes, resume redirects), `vercel.json` host rewrites |
| **Database & Cache** | Firebase Admin SDK / Firestore (`firebase`, `firebase-admin`), Vercel KV (`@vercel/kv`) |
| **AI & Voice** | Vercel AI SDK (`ai`), Google Gemini (`@ai-sdk/google`), Groq (`@ai-sdk/groq`) with multi-key failover (`lib/apiKeyManager.ts`), `msedge-tts` |
| **Payments & Email** | Stripe (`stripe`, `@stripe/stripe-js`), Resend, Nodemailer |
| **Docs & Testing** | Fumadocs (`fumadocs-mdx`, `fumadocs-ui`), Vitest (`vitest`, `@testing-library/react`, `jsdom`, `msw`) |

---

## 📁 Project Structure

```text
├── app/
│   ├── (auth)/              # Sign-in, sign-up, password reset, verification
│   ├── (root)/              # Interview room & feedback pages
│   ├── admin/               # Admin dashboard (users, interviews, feedbacks, keys, revenue)
│   ├── api/                 # API routes (admin, clerk, interview, meow, payment, resume, vapi)
│   ├── documentation/       # Fumadocs documentation routes (/documentation)
│   ├── user/                # Candidate dashboard, onboarding, profile, resume workspace
│   └── ...                  # Marketing, blog, games, pricing, legal, maintenance pages
├── components/              # Shared UI, interview, resume builder, landing, and game components
├── content/docs/            # MDX documentation source (dev/ and user/)
├── firebase/                # Firebase client & admin initialization
├── lib/                     # Server actions, auth, crypto, store, API key manager, utilities
├── __tests__/               # Vitest unit & component tests
├── proxy.ts                 # Clerk auth guard, maintenance mode, and route/subdomain proxy
└── vercel.json              # Host-based redirects and subdomain rewrites
```

---

## 🏁 Development Setup

### Prerequisites
- Node.js 18+ (recommended Node 20+)
- npm

### Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables in .env.local
# (Clerk, Firebase Admin, Gemini/Groq API keys, Stripe, Vercel KV, Resend, etc.)

# 3. Start the Next.js development server (Turbopack)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. In-app documentation is available at [http://localhost:3000/documentation](http://localhost:3000/documentation).

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Next.js development server with Turbopack |
| `npm run build` | Creates an optimized production build |
| `npm run start` | Runs the production server |
| `npm run lint` | Runs Next.js ESLint checks |
| `npm test` | Runs the Vitest test suite once (`vitest run`) |
| `npm run test:watch` | Runs Vitest in watch mode |

---

## 📄 License and Copyright

Copyright © 2026 Mockrithm. All rights reserved.

Unauthorized copying, distribution, modification, or download of this software, via any medium, is strictly prohibited. This code is confidential and proprietary to the copyright holders.
