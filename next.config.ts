import type { NextConfig } from "next";

const DEFAULT_MINT = "So11111111111111111111111111111111111111112";
// API origin to proxy the backend's bundled demo logos and avatars through, for hosts
// where the API shares the web origin under a path (Devin Apps). Unset elsewhere.
const DEMO_ASSET_PROXY_URL = process.env.DEMO_ASSET_PROXY_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  // Self-contained server for the container image (Dockerfile).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async redirects() {
    return [{ source: "/trade", destination: `/trade/${DEFAULT_MINT}`, permanent: false }];
  },
  async rewrites() {
    if (!DEMO_ASSET_PROXY_URL) return [];
    return [
      { source: "/demo/logos/:file", destination: `${DEMO_ASSET_PROXY_URL}/demo/logos/:file` },
      { source: "/demo/avatars/:file", destination: `${DEMO_ASSET_PROXY_URL}/demo/avatars/:file` },
    ];
  },
};

export default nextConfig;
