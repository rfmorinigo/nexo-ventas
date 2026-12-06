import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { remoteConnection } from "../src/infrastructure/remote-connection.mjs";

const migrate = process.argv[2] === "migrate";
const dir = new URL("../supabase/migrations/", import.meta.url);
const files = (await readdir(dir))
  .filter((name) => name.endsWith(".sql"))
  .sort();
const client = new pg.Client(
  remoteConnection(
    migrate
      ? process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL
      : process.env.DATABASE_URL,
  ),
);
try {
  await client.connect();
  await client.query(migrate ? "BEGIN" : "BEGIN READ ONLY");
  if (migrate) {
    await client.query("SET LOCAL lock_timeout = '20s'");
    await client.query("SELECT pg_advisory_xact_lock(751035,1)");
  }
  const {
    rows: [state],
  } = await client.query(
    "SELECT to_regnamespace('nexo') AS schema, to_regclass('nexo.schema_migrations') AS ledger",
  );
  if (!state.ledger) {
    if (!migrate)
      throw Error("Falta inicializar la base con npm run db:migrate.");
    if (state.schema)
      throw Error(
        "Ya existe el esquema nexo sin historial de esta herramienta. Revisá las migraciones existentes antes de continuar.",
      );
    await client.query(
      "CREATE SCHEMA nexo; REVOKE ALL ON SCHEMA nexo FROM PUBLIC; CREATE TABLE nexo.schema_migrations(name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
  }
  const { rows: applied } = await client.query(
    "SELECT name,checksum FROM nexo.schema_migrations ORDER BY name",
  );
  if (applied.some((row, i) => row.name !== files[i]))
    throw Error("El historial de la base difiere del proyecto.");
  for (const [i, name] of files.entries()) {
    const sql = (await readFile(new URL(name, dir), "utf8")).replaceAll(
      "\r\n",
      "\n",
    );
    const checksum = createHash("sha256").update(sql).digest("hex");
    if (applied[i]) {
      if (applied[i].checksum !== checksum)
        throw Error("Cambió una migración aplicada: " + name);
    } else {
      if (!migrate) throw Error("Migración pendiente: " + name);
      await client.query(sql);
      await client.query(
        "INSERT INTO nexo.schema_migrations(name,checksum) VALUES($1,$2)",
        [name, checksum],
      );
      console.log("Preparada", name);
    }
  }
  await client.query(
    "SELECT p.id, u.id FROM nexo.products p LEFT JOIN nexo.inventory_units u ON u.product_id=p.id LIMIT 0",
  );
  await client.query("SELECT id FROM nexo.members LIMIT 0");
  const exposed = await client.query(
    "SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') AND has_schema_privilege(oid,'nexo','USAGE')",
  );
  if (exposed.rowCount)
    throw Error(
      "El esquema nexo debe ser privado para los roles de la API pública.",
    );
  await client.query("COMMIT");
  console.log("Conexión, esquema privado y migraciones verificados.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  // Driver diagnostics can contain connection details. Never log the URI.
  console.error(
    error.code
      ? "Error de PostgreSQL o conexión (" +
          error.code +
          "). Revisá conexión, certificados y permisos."
      : error.message,
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
