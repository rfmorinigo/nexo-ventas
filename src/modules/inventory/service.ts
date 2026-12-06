import type { Actor } from "../../shared/contracts";
import { owner } from "../identity/service";
import { assert } from "../../shared/errors";
import { database, id, now } from "../../infrastructure/database";
import { activityStatement } from "../activity/repository";
import {
  findProduct,
  insertProductStatement,
  updateProductStatement,
} from "./repository";
import { parseProduct } from "./rules";
import { parseUnits, unitStatements, unitsFor } from "./units";
export async function createProduct(actor: Actor, input: unknown) {
  owner(actor);
  const data = parseProduct(input),
    key = id();
  data.sku ||= "NX-" + key.toUpperCase();
  const units =
    data.tracking === "serial"
      ? parseUnits((input as { units?: unknown }).units ?? [], [])
      : [];
  await database().batch([
    insertProductStatement(data, key, now()),
    ...unitStatements(key, units),
    activityStatement(
      actor,
      "Producto creado",
      key,
      data.sku + " · " + data.name,
    ),
  ]);
  return key;
}
export async function updateProduct(actor: Actor, key: string, input: unknown) {
  owner(actor);
  const data = parseProduct(input),
    { version, units: inputUnits } = input as {
      version: number;
      units?: unknown;
    };
  assert(Number.isSafeInteger(version) && version > 0, "Versión inválida.");
  const current = await findProduct(key);
  assert(current, "Producto inexistente.", 404);
  assert(
    current.tracking === data.tracking,
    "El seguimiento por unidad o cantidad se elige al dar de alta el modelo.",
  );
  data.sku ||= current.sku;
  const currentUnits = data.tracking === "serial" ? await unitsFor(key) : [];
  const units =
    inputUnits === undefined ? [] : parseUnits(inputUnits, currentUnits);
  assert(
    data.tracking === "serial" || !units.length,
    "Esta referencia se gestiona por cantidad.",
  );
  await database().batch([
    updateProductStatement(data, key, version, now()),
    ...unitStatements(key, units),
    activityStatement(
      actor,
      "Producto actualizado",
      key,
      data.sku + " · " + data.name,
    ),
  ]);
}
export async function archiveProduct(
  actor: Actor,
  key: string,
  input: unknown,
) {
  owner(actor);
  const p = await findProduct(key);
  assert(p, "Producto inexistente.", 404);
  await updateProduct(actor, key, {
    ...p,
    status: "archived",
    version: (input as { version: number }).version,
  });
}
