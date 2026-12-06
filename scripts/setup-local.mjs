import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { bundle } from "./bundle.mjs";
if (process.env.DATABASE_URL)
  throw new Error("Usá setup:local con la configuración local de Nexo.");
const file = ".env.local";
let envText = "";
try {
  envText = await readFile(file, "utf8");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (/^\s*DATABASE_URL\s*=\s*[^\s#]/m.test(envText))
  throw new Error("Esta carpeta ya tiene una conexión PostgreSQL externa.");
const token =
  envText.match(/^NEXO_SETUP_TOKEN=(.+)$/m)?.[1]?.trim() ||
  randomBytes(32).toString("hex");
if (!/^NEXO_SETUP_TOKEN=.+$/m.test(envText))
  await writeFile(file, "\nNEXO_SETUP_TOKEN=" + token + "\n", {
    flag: "a",
    mode: 0o600,
  });
const { installLocalSchema, closeDriver } = await import(
  await bundle("scripts/local-tools.ts")
);
try {
  await installLocalSchema();
} finally {
  await closeDriver();
}
console.log("Inventario local preparado. Ejecutá npm run dev.");
console.log("Primer administrador en http://localhost:5173/login?setup=1");
console.log("Código inicial privado:", token);
