import { PGlite, types as liteTypes } from "@electric-sql/pglite";
import pg from "pg";
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { remoteConnection } from "./remote-connection.mjs";

type RecordRow = Record<string, unknown>;
export interface QueryPort {
  query(sql: string, values?: unknown[]): Promise<{ rows: RecordRow[] }>;
}
interface Driver extends QueryPort {
  local?: PGlite;
  transaction<T>(job: (query: QueryPort) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
const asNumber = (s: string) => {
  const n = Number(s);
  if (!Number.isSafeInteger(n)) throw new RangeError("Importe fuera de rango.");
  return n;
};
async function open(): Promise<Driver> {
  if (process.env.VERCEL === "1" && !process.env.DATABASE_URL) {
    throw new Error("Configurá DATABASE_URL para el servidor de Nexo en Vercel.");
  }
  if (process.env.DATABASE_URL) {
    const pool = new pg.Pool({
      ...remoteConnection(process.env.DATABASE_URL),
      max: 5,
      types: {
        getTypeParser(oid, format) {
          return [20, 1700].includes(oid)
            ? asNumber
            : pg.types.getTypeParser(oid, format);
        },
      },
    });
    return {
      query: (sql, args) => pool.query(sql, args),
      async transaction(job) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          // SET LOCAL also works with transaction pooling.
          await client.query("SET LOCAL search_path TO nexo, public");
          const result = await job(client);
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  }
  const memory = process.env.NEXO_TEST_MEMORY === "1";
  const directory = path.resolve(
    process.env.NEXO_LOCAL_DIR || ".nexo",
    "postgres",
  );
  if (!memory) await mkdir(directory, { recursive: true });
  const db = await PGlite.create({
    dataDir: memory ? "memory://" : directory,
    parsers: { [liteTypes.INT8]: asNumber, [liteTypes.NUMERIC]: asNumber },
  });
  await db.exec("SET search_path TO nexo, public");
  return {
    local: db,
    query: (sql, args) => db.query(sql, args),
    transaction: (fn) => db.transaction(fn),
    close: () => db.close(),
  };
}
const shared = globalThis as typeof globalThis & {
  nexoDriver?: Promise<Driver>;
};
export const driver = () => (shared.nexoDriver ??= open());
export async function closeDriver() {
  if (shared.nexoDriver) {
    await (await shared.nexoDriver).close();
    delete shared.nexoDriver;
  }
}
export async function installLocalSchema() {
  if (process.env.DATABASE_URL)
    throw new Error("La preparación local requiere una base local.");
  const db = await driver(),
    dir = path.join(process.cwd(), "supabase", "migrations");
  // Each file is applied and recorded atomically. No production credentials are needed.
  await db.query(
    "CREATE TABLE IF NOT EXISTS public.nexo_local_migrations (name text PRIMARY KEY)",
  );
  for (const file of (await readdir(dir))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    const applied = await db.query(
      "SELECT name FROM public.nexo_local_migrations WHERE name=$1",
      [file],
    );
    if (applied.rows.length) continue;
    const sql = await readFile(path.join(dir, file), "utf8");
    // PGlite's exec supports SQL scripts with PL/pgSQL bodies.
    const dbInstance = db.local!;
    await dbInstance.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query(
        "INSERT INTO public.nexo_local_migrations(name) VALUES($1)",
        [file],
      );
    });
  }
}
