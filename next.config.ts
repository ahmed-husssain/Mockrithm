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
  serverExternalPackages: ["pdf-parse", "msedge-tts", "firebase-admin"],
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
};

export default withMDX(nextConfig);
