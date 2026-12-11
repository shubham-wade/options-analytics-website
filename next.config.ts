import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["kiteconnect", "mongodb"],
  outputFileTracingIncludes: {
    "/api/[...path]": ["./data/**/*", "./packages/domain/flows/fii-dii.json"],
  },
  eslint: { ignoreDuringBuilds: true },
  // Dev server blocks other hosts. These let an ngrok tunnel load the app.
  allowedDevOrigins: ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.app", "*.ngrok.io"],
};

export default nextConfig;
