import test from "node:test";
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import pg from "pg";
import { remoteConnection } from "../src/infrastructure/remote-connection.mjs";

test("El pooler de Supabase usa la CA publicada y verifica el nombre del servidor", () => {
  const config = remoteConnection(
    "postgresql://postgres@aws-0-sa-east-1.pooler.supabase.com:6543/postgres",
  );
  assert.equal(
    new URL(config.connectionString).searchParams.get("sslmode"),
    "verify-full",
  );
  const { ssl } = new pg.Client(config) as unknown as {
    ssl: {
      ca: string;
      rejectUnauthorized?: boolean;
      checkServerIdentity?: unknown;
    };
  };
  assert.equal(
    new X509Certificate(ssl.ca).fingerprint256,
    "80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA",
  );
  assert.notEqual(ssl.rejectUnauthorized, false);
  assert.equal(ssl.checkServerIdentity, undefined);
});
