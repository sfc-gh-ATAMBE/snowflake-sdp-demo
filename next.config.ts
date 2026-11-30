import type { NextConfig } from "next";

const isPages = process.env.BUILD_TARGET === "pages";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  // Standalone output is only needed for container / App Runtime deploys.
  output: isPages ? "export" : process.env.SDP_STANDALONE ? "standalone" : undefined,
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  ...(isPages ? { images: { unoptimized: true } } : {}),
  serverExternalPackages: ["snowflake-sdk"],
  outputFileTracingIncludes: { "/api/**": ["./data/SOURCES.md"] },
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    serverActions: { allowedOrigins: ["*.snowflakecomputing.app", "localhost:8000"] },
  },
};
export default nextConfig;
