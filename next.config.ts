import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async rewrites() {
    return [{ source: "/manus-routes.json", destination: "/xanouar-routes.json" }];
  },
};

export default nextConfig;
