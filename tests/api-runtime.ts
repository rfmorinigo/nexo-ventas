import {
  closeDriver,
  installLocalSchema,
} from "../src/infrastructure/postgres";
import { database } from "../src/infrastructure/database";
import { GET } from "../app/api/[...path]/route";
export async function testRuntime(setupToken: string) {
  if (process.env.NEXO_TEST_MEMORY !== "1" || process.env.DATABASE_URL)
    throw Error("La suite requiere PostgreSQL en memoria.");
  process.env.NEXO_SETUP_TOKEN = setupToken;
  await installLocalSchema();
  return {
    db: database(),
    dispatchFetch: (url: string, init?: RequestInit) =>
      GET(new Request(url, init)),
    dispose: closeDriver,
  };
}
