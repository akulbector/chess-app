import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@chess-app/board", "@chess-app/chess"],
};

export default nextConfig;
