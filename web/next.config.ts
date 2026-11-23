import path from "node:path";
import type { NextConfig } from "next";

// The repo root holds code shared with the mobile app (../shared), so both
// Turbopack and output tracing need to see one level up.
const repoRoot = path.join(__dirname, "..");

const nextConfig: NextConfig = {
  turbopack: {
    root: repoRoot,
  },
  outputFileTracingRoot: repoRoot,
  // resvg is a native addon and harfbuzzjs loads its wasm from disk; load both
  // from node_modules instead of bundling.
  serverExternalPackages: ["@resvg/resvg-js", "harfbuzzjs"],
  // Poster fonts and the HarfBuzz wasm are read from disk at runtime.
  outputFileTracingIncludes: {
    "/api/poster": ["./src/assets/fonts/**", "./node_modules/harfbuzzjs/dist/*.wasm"],
  },
};

export default nextConfig;
