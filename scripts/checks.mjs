import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { bundle } from "./bundle.mjs";
const integration = process.argv[2] === "integration";
const files = integration
  ? [
      "scripts/integration-test.mjs",
      "scripts/commerce-integration-test.mjs",
      "tests/workshop.integration.ts",
    ]
  : (await readdir("tests"))
      .filter((f) => f.endsWith(".test.ts"))
      .map((f) => "tests/" + f);
const args = [];
for (const file of files) args.push(fileURLToPath(await bundle(file)));
const res = spawnSync(
  process.execPath,
  ["--test", "--test-concurrency=1", ...args],
  {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: "", NEXO_TEST_MEMORY: "1" },
  },
);
process.exitCode = res.status ?? 1;
