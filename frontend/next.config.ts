import type { NextConfig } from "next";
import path from "node:path";

const apiOrigin = (() => {
  try {
    const raw = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
    return new URL(raw).origin;
  } catch {
    return "http://localhost:8000";
  }
})();

const isDev = process.env.NODE_ENV !== "production";

const cspDirectives = [
  "default-src 'self'",
  // Next.js hydration uses inline scripts; dev mode also requires 'unsafe-eval' for source maps/HMR
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin}${isDev ? " ws://localhost:3000 ws://127.0.0.1:3000" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  // Enable strict React checks in dev to catch unsafe effect/state bugs early
  reactStrictMode: true,
  // Enable gzip compression and hide X-Powered-By header
  compress: true,
  poweredByHeader: false,
  // Pin tracing root to `frontend/` so parent-directory lockfiles don't trigger warnings
  outputFileTracingRoot: path.join(__dirname),
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: cspDirectives },
        ],
      },
    ];
  },
};

export default nextConfig;
