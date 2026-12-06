import { database, id, rows } from "../../infrastructure/database";
import { CONDITIONS } from "../../shared/contracts";
import { assert } from "../../shared/errors";
import type { InventoryUnit, UnitDraft, Movement } from "../../shared/units";
import type { Actor } from "../../shared/contracts";
import { owner } from "../identity/service";
import { field } from "./hardware";

export function parseUnits(
  input: unknown,
  current: InventoryUnit[],
): UnitDraft[] {
  assert(
    Array.isArray(input) && input.length <= 2000,
    "Revisá las unidades físicas del modelo.",
  );
  const byId = new Map(current.map((u) => [u.id, u]));
  const ids = new Set<string>(),
    tags = new Set<string>(),
    serials = new Set<string>();
  const parsed = input.map((raw) => {
    assert(raw && typeof raw === "object", "Unidad inválida.");
    const uid = field(raw.id, 100, "el identificador") || undefined,
      old = uid ? byId.get(uid) : undefined;
    assert(
      !uid || (old && !ids.has(uid)),
      "La unidad no pertenece a este modelo o está repetida.",
    );
    if (uid) ids.add(uid);
    const tag = field(raw.assetTag, 80, "el código interno").toUpperCase(),
      serial =
        field(raw.serial, 120, "el número de serie").toUpperCase() || null;
    assert(
      tag && !tags.has(tag) && (!serial || !serials.has(serial)),
      "Cada máquina necesita un código único y una serie sin repetir.",
    );
    tags.add(tag);
    if (serial) serials.add(serial);
    const location = field(raw.location, 80, "la ubicación"),
      technicalNotes = field(raw.technicalNotes, 500, "las notas de taller");
    assert(
      location && CONDITIONS.includes(raw.condition),
      "Indicá la condición y la ubicación de la unidad.",
    );
    assert(
      raw.costCents == null ||
        (Number.isSafeInteger(raw.costCents) &&
          raw.costCents >= 0 &&
          raw.costCents <= 100000000000),
      "Costo de adquisición inválido.",
    );
    const unit: UnitDraft = {
      id: uid,
      assetTag: tag,
      serial,
      location,
      condition: raw.condition,
      technicalNotes,
      costCents: raw.costCents ?? null,
      state: raw.state,
    };
    if (old?.state === "allocated" || old?.state === "sold") {
      assert(
        Object.entries(unit).every(
          ([k, v]) => old[k as keyof InventoryUnit] === v,
        ),
        "La unidad está vinculada a una venta y no se puede editar.",
        409,
      );
    } else
      assert(
        ["available", "service", "retired"].includes(unit.state),
        "Estado técnico inválido.",
      );
    return unit;
  });
  assert(
    current.every((u) => ids.has(u.id)),
    "Para retirar una unidad marcala de baja y conservá su historial.",
  );
  return parsed;
}
export function unitStatements(productId: string, units: UnitDraft[]) {
  return units.map((u) => {
    const data = [
      u.assetTag,
      u.serial,
      u.location,
      u.condition,
      u.technicalNotes,
      u.costCents,
      u.state,
    ];
    return u.id
      ? database()
          .prepare(
            "UPDATE inventory_units SET asset_tag=?,serial=?,location=?,condition=?,technical_notes=?,cost_cents=?,state=? WHERE product_id=? AND id=?",
          )
          .bind(...data, productId, u.id)
      : database()
          .prepare(
            "INSERT INTO inventory_units(asset_tag,serial,location,condition,technical_notes,cost_cents,state,product_id,id) VALUES (?,?,?,?,?,?,?,?,?)",
          )
          .bind(...data, productId, id());
  });
}
export const unitsFor = (productId: string) =>
  rows<InventoryUnit>(
    "SELECT * FROM inventory_units WHERE product_id=? ORDER BY asset_tag",
    productId,
  );
export async function recentMovements(actor: Actor, productId: string) {
  owner(actor);
  return rows<Movement>(
    "SELECT * FROM stock_movements WHERE product_id=? ORDER BY id DESC LIMIT 100",
    productId,
  );
}
