import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { bundle } from "./bundle.mjs";
process.env.NEXO_LOCAL_DIR = resolve(".nexo/demo");
process.env.DATABASE_URL = "";
process.env.NEXO_DEMO = "1";
for (const key of ["MP_ACCESS_TOKEN", "MP_WEBHOOK_SECRET", "PUBLIC_ORIGIN"])
  process.env[key] = "";
await mkdir(process.env.NEXO_LOCAL_DIR, { recursive: true });
const file = resolve(process.env.NEXO_LOCAL_DIR, "accesos.json");
let users;
try {
  users = JSON.parse(await readFile(file, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  users = Object.fromEntries(
    ["admin.demo", "dueno.demo", "revendedor.demo"].map((u) => [
      u,
      randomBytes(12).toString("base64url"),
    ]),
  );
  await writeFile(file, JSON.stringify(users, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
}
const { installLocalSchema, seedWorkshop, closeDriver } = await import(
  await bundle("scripts/local-tools.ts")
);
try {
  await installLocalSchema();
  await seedWorkshop(users);
} finally {
  await closeDriver();
}
console.log(
  "\nNexo · demostración local. Accesos para http://localhost:5173/login",
);
for (const [user, password] of Object.entries(users))
  console.log(user + "   " + password);
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    "5173",
  ],
  { stdio: "inherit", env: process.env },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
