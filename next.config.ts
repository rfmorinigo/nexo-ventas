import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: { cpus: 2 },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/api/**": ["./src/infrastructure/supabase-root-2021.crt"],
  },
  turbopack: { root: process.cwd() },
};
export default config;
