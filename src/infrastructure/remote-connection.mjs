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
  }
  return { connectionString: url.href, connectionTimeoutMillis: 10000 };
}
