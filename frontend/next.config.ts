import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Enable strict React checks in dev to catch unsafe effect/state bugs early
  reactStrictMode: true,
  // Pin tracing root to `frontend/` so parent-directory lockfiles don't trigger warnings
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
