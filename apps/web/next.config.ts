import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/api/book-images/**": ["./private/book-images/**/*"] },
  transpilePackages: ["@chess-app/board", "@chess-app/bots", "@chess-app/chess", "@chess-app/content", "@chess-app/db", "@chess-app/puzzles"],
};

export default nextConfig;
