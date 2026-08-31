import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/usa",
  assetPrefix: "/usa",
  allowedDevOrigins: ["192.168.0.94"],
  trailingSlash: true,
};

export default nextConfig;
