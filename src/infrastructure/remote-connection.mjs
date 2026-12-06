import path from "node:path";

export function remoteConnection(value) {
  if (!value) throw Error("Configurá DATABASE_URL en el entorno del servidor.");
  const url = new URL(value);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw Error("La conexión debe ser una URI de PostgreSQL.");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!local) {
    if (
      url.searchParams.has("uselibpqcompat") ||
      ["disable", "no-verify"].includes(url.searchParams.get("sslmode"))
    )
      throw Error(
        "La conexión externa requiere TLS con verificación del certificado.",
      );
    url.searchParams.set("sslmode", "verify-full");
    const host = url.searchParams.get("host") || url.hostname;
    if (
      (host.endsWith(".pooler.supabase.com") ||
        /^db\.[a-z0-9]+\.supabase\.co$/.test(host)) &&
      !url.searchParams.has("sslrootcert")
    ) {
      url.searchParams.set(
        "sslrootcert",
        path.join(process.cwd(), "src/infrastructure/supabase-root-2021.crt"),
      );
    }
  }
  return { connectionString: url.href, connectionTimeoutMillis: 10000 };
}
