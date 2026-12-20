import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

const withMDX = createMDX();

const REQUIRED_FIREBASE_PUBLIC_VARS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
] as const;

if (process.env.npm_lifecycle_event === "build") {
  for (const key of REQUIRED_FIREBASE_PUBLIC_VARS) {
    if (!process.env[key]) {
      throw new Error(`Missing required Firebase env var: ${key}`);
    }
  }
}

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-parse", "msedge-tts", "firebase-admin", "puppeteer"],
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion", "date-fns", "dayjs"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "img.clerk.com",
      },
      {
        protocol: "https",
        hostname: "images.clerk.dev",
      },
    ],
  },
  async headers() {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://accounts.mockrithm.me https://cdn.paddle.com https://sandbox-cdn.paddle.com https://cdn.jsdelivr.net https://va.vercel-scripts.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
      "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net",
      "img-src 'self' data: blob: https://img.clerk.com https://images.clerk.dev https://*.googleusercontent.com",
      "media-src 'self' blob: data:",
      "worker-src 'self' blob:",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.groq.com https://*.clerk.accounts.dev https://*.clerk.com https://accounts.mockrithm.me https://*.paddle.com https://*.upstash.io https://api.vapi.ai wss://*.vapi.ai",
      "frame-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://accounts.mockrithm.me https://*.paddle.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default withMDX(nextConfig);
