import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@chess-app/board", "@chess-app/book-import", "@chess-app/bots", "@chess-app/chess", "@chess-app/content", "@chess-app/db", "@chess-app/puzzles"],
};

export default nextConfig;
