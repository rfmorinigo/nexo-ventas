import { build } from "esbuild";
import { resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";
export async function bundle(entry) {
  const target = resolve(
    "outputs/tools",
    basename(entry).replace(/\.(ts|mjs)$/, ".mjs"),
  );
  await build({
    entryPoints: [entry],
    outfile: target,
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
    logLevel: "warning",
  });
  return pathToFileURL(target).href;
}
