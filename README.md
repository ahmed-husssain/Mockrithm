# Mockrithm

Mockrithm is a proprietary, enterprise-grade AI mock interview, ATS resume builder, and interactive career-readiness platform. It combines low-latency voice interviews, a live Monaco coding sandbox, AI resume parsing and scoring, and an integrated developer/user documentation portal.

🌐 **Website**: [https://mockrithm.me](https://mockrithm.me) · 📖 **Docs**: [https://docs.mockrithm.me](https://docs.mockrithm.me)

---

## 🎬 Product Overview & Demo

[![Watch the Mockrithm Launch Video](./brag-output/brag.jpg)](./brag-output/brag.mp4)

> 📹 **[Watch the 20s Launch Video (1080p 60fps)](./brag-output/brag.mp4)**: Experience real-time conversational AI voice telemetry, live code execution, and interview readiness analytics in action.

---

> **Note:** This is a commercial product. The source code, prompts, assets, and design systems are proprietary and protected under copyright law.

---

## ✨ Core Capabilities

- **AI Voice & Technical Interviews (`/interview`, `/user/take-interview`)**: Conversational mock interviews with speech-to-text, Edge Neural TTS (`msedge-tts`), STAR response analysis (`/api/interview/analyze-star`), WPM/filler-word telemetry, and Monaco Editor coding sandboxes (`@monaco-editor/react`).
- **AI Resume Parser & ATS Workspace (`/user/dashboard/resume/*`)**: PDF upload & text extraction (`pdf-parse` with `DOMMatrix` Node polyfill), structured JSON parsing via Google Gemini (`@ai-sdk/google`), ATS scoring (`/api/resume/score`), AI autofix & summary enhancement (`/api/resume/autofix`, `/api/resume/improve-summary`), template builder, and PDF export (`/api/resume/export`, `puppeteer` / `jspdf`).
- **Meow AI Assistant (`/api/meow/*`)**: Integrated conversational assistant with chat, STT, TTS, rate limits, and status endpoints.
- **Interactive Learning Games (`/games`)**: Gamified technical practice modules hosted under the `games.mockrithm.me` subdomain.
- **Admin Console (`/admin`)**: User management, interview & feedback moderation, API key management (`/api/admin/keys`), payment settings, and dynamic maintenance mode (`/api/maintenance`).
- **In-App Documentation (`/documentation`)**: Built-in Fumadocs (`fumadocs-core`, `fumadocs-mdx`, `fumadocs-ui`) documentation powered by MDX files in `content/docs/`.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack) + React 19 + TypeScript
- **Styling & UI**: Tailwind CSS v4, Radix UI primitives, Lucide icons, Recharts
- **Animations & 3D**: Framer Motion, GSAP, Lenis, Three.js, OGL
- **Authentication & Routing**: Clerk (`@clerk/nextjs`) + `proxy.ts` (maintenance mode, protected routes, subdomain & resume URL handling) + `vercel.json` subdomain rewrites
- **Database & Cache**: Firebase Admin SDK / Firestore (`firebase`, `firebase-admin`), Vercel KV (`@vercel/kv`)
- **AI & Voice**: Vercel AI SDK (`ai`), Google Gemini (`@ai-sdk/google`), Groq (`@ai-sdk/groq`) with multi-key load balancing (`lib/apiKeyManager.ts`), Microsoft Edge Neural TTS (`msedge-tts`)
- **Payments & Email**: Stripe (`stripe`, `@stripe/stripe-js`), Resend, Nodemailer
- **Documentation**: Fumadocs (`fumadocs-core`, `fumadocs-mdx`, `fumadocs-ui`)
- **Testing**: Vitest (`vitest`, `@testing-library/react`, `jsdom`, `msw`)

---

## 📁 Project Structure

```text
├── app/
│   ├── (auth)/              # Sign-in, sign-up, password reset, verification
│   ├── (root)/              # Interview room & feedback pages
│   ├── admin/               # Admin dashboard (users, interviews, feedbacks)
│   ├── api/                 # API routes (admin, clerk, interview, meow, payment, resume, vapi)
│   ├── documentation/       # Fumadocs documentation routes (/documentation)
│   ├── user/                # Candidate dashboard, onboarding, profile, resume workspace
│   └── ...                  # Marketing, blog, pricing, legal, maintenance pages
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
# (Clerk, Firebase Admin, Gemini/Groq API keys, Stripe, Resend, etc.)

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
