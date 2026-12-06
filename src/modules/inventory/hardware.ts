import {
  blankEquipment,
  CAPACITY_UNITS,
  DISK_TYPES,
  FORM_FACTORS,
  GRAPHICS_TYPES,
  RAM_TYPES,
  type Equipment,
} from "../../shared/hardware";
import { assert } from "../../shared/errors";
export function field(value: unknown, max: number, label: string) {
  if (value == null) return "";
  assert(
    typeof value === "string" && value.trim().length <= max,
    "Revisá " + label + ".",
  );
  return value.trim();
}
function optionalNumber(v: unknown, max: number, integer = false) {
  if (v == null || v === "") return null;
  assert(
    (typeof v === "string" && v.trim() !== "") || typeof v === "number",
    "Capacidad inválida.",
  );
  const n = Number(v);
  assert(
    Number.isFinite(n) &&
      n > 0 &&
      n <= max &&
      (!integer || Number.isInteger(n)),
    "Capacidad o velocidad inválida.",
  );
  return n;
}
function choice<T extends string>(
  v: unknown,
  values: readonly T[],
  label: string,
): T {
  assert(
    values.some((item) => item === v),
    "Revisá " + label + ".",
  );
  return v as T;
}
export function parseEquipment(v: unknown): Equipment {
  assert(
    v && typeof v === "object" && !Array.isArray(v),
    "Ficha técnica inválida.",
  );
  const d = v as Record<string, unknown>,
    e = blankEquipment();
  for (const key of [
    "model",
    "cpuBrand",
    "cpuModel",
    "cpuGeneration",
    "graphicsModel",
    "motherboard",
    "powerSupply",
    "operatingSystem",
    "accessories",
    "observations",
  ] as const) {
    e[key] = field(
      d[key],
      key === "observations" || key === "accessories" ? 500 : 100,
      key,
    );
  }
  e.type = choice(d.type ?? "Notebook", FORM_FACTORS, "el formato");
  e.graphicsType = choice(
    d.graphicsType ?? "",
    ["", ...GRAPHICS_TYPES] as const,
    "la tarjeta gráfica",
  );
  e.ramType = choice(
    d.ramType === "Otro" ? "Otra" : (d.ramType ?? ""),
    ["", ...RAM_TYPES] as const,
    "el tipo de RAM",
  );
  e.ramGb = optionalNumber(d.ramGb, 100000, true);
  e.cpuSpeed = optionalNumber(d.cpuSpeed, 100);
  const disks =
    d.disks ??
    (d.diskCapacity
      ? [{ type: d.diskType, capacity: d.diskCapacity, unit: d.diskUnit }]
      : []);
  assert(
    Array.isArray(disks) && disks.length <= 32,
    "Se admiten hasta 32 discos por equipo.",
  );
  e.disks = disks.map((disk) => {
    assert(disk && typeof disk === "object", "Disco inválido.");
    const capacity = optionalNumber(disk.capacity, 1000000);
    assert(capacity, "Completá la capacidad de cada disco.");
    return {
      type: choice(disk.type, DISK_TYPES, "el tipo de disco"),
      capacity,
      unit: choice(disk.unit, CAPACITY_UNITS, "la unidad del disco"),
    };
  });
  return e;
}
