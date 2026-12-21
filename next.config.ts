import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Pin the Turbopack workspace root to this project so lockfiles in parent
  // directories (e.g. a home directory) are not picked up during builds.
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
