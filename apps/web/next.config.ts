// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.CODESPACES ? "/tmp/next-cache" : ".next",
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "flagcdn.com" },
    ],
  },
};

export default nextConfig;