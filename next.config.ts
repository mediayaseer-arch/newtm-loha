import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    output: "standalone",
    allowedDevOrigins: [
      "localhost:3000",
      "127.0.0.1:3000",
      "localhost:5000",
      "127.0.0.1:5000",
      "*.run.app",
      "*.a.run.app",
      "*.europe-west2.run.app",
      "ais-dev-umvwm75dfxnucokgsobpy4-108877937873.europe-west2.run.app",
      "ais-pre-umvwm75dfxnucokgsobpy4-108877937873.europe-west2.run.app",
      "*.replit.dev",
      "*.repl.co",
      "*.replit.app",
    ],
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: true,
    },
  };
}
