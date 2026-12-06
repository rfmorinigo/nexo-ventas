import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: { cpus: 2 },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  turbopack: { root: process.cwd() },
};
export default config;
