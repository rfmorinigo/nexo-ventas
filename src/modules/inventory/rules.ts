import { parseEquipment } from "./hardware";
import { publicSpecs, isComputer } from "../../shared/hardware";
import type { Product, ProductInput } from "../../shared/contracts";
import { CATEGORIES, CONDITIONS } from "../../shared/contracts";
import { assert } from "../../shared/errors";
const trimmed = (v: unknown, max: number, label: string, required = true) => {
  assert(typeof v === "string", `${label}: valor inválido.`);
  const s = v.trim();
  assert(
    (!required || s.length > 0) && s.length <= max,
    `${label}: completá el campo (máximo ${max} caracteres).`,
  );
  return s;
};
export function parseProduct(value: unknown): ProductInput {
  assert(!!value && typeof value === "object", "Producto inválido.");
  const v = value as Record<string, unknown>;
  const category = trimmed(v.category, 40, "Categoría");
  assert(CATEGORIES.includes(category as never), "Categoría inválida.");
  const condition = trimmed(v.condition, 30, "Condición");
  assert(CONDITIONS.includes(condition as never), "Condición inválida.");
  assert(
    ["available", "service", "archived"].includes(v.status as string),
    "Estado inválido.",
  );
  assert(
    Number.isSafeInteger(v.priceCents) &&
      Number(v.priceCents) > 0 &&
      Number(v.priceCents) <= 100000000000,
    "El precio debe ser mayor a cero y tener como máximo dos decimales.",
  );
  for (const field of ["quantity", "minStock"])
    assert(
      Number.isSafeInteger(v[field]) &&
        Number(v[field]) >= 0 &&
        Number(v[field]) <= 100000,
      "Las cantidades deben ser enteros entre 0 y 100.000.",
    );
  const equipment =
    v.equipment == null ? undefined : parseEquipment(v.equipment);
  assert(
    !equipment || isComputer(category),
    "La ficha técnica corresponde a una computadora.",
  );
  const tracking = v.tracking ?? "bulk";
  assert(tracking === "bulk" || tracking === "serial", "Seguimiento inválido.");
  assert(
    v.costCents == null ||
      (Number.isSafeInteger(v.costCents) &&
        Number(v.costCents) >= 0 &&
        Number(v.costCents) <= 100000000000),
    "Costo inválido.",
  );
  assert(
    v.stockAlertEnabled === undefined ||
      typeof v.stockAlertEnabled === "boolean",
    "Alerta de stock inválida.",
  );
  return {
    equipment,
    tracking,
    costCents: v.costCents == null ? null : Number(v.costCents),
    stockAlertEnabled: v.stockAlertEnabled === true,
    sku: trimmed(v.sku ?? "", 40, "SKU", false).toUpperCase(),
    name: trimmed(v.name, 100, "Nombre"),
    category: category as ProductInput["category"],
    brand: trimmed(v.brand, 40, "Marca", false),
    specs: equipment
      ? publicSpecs(equipment)
      : trimmed(v.specs, 2000, "Características", false),
    condition: condition as ProductInput["condition"],
    location: trimmed(v.location, 60, "Ubicación"),
    priceCents: Number(v.priceCents),
    quantity: Number(v.quantity),
    minStock: Number(v.minStock),
    status: v.status as ProductInput["status"],
  };
}
export function available(product: Product) {
  return product.status === "available" && product.quantity > 0;
}
export function stockSummary(products: Product[]) {
  const active = products.filter((p) => p.status !== "archived");
  return {
    references: active.length,
    units: active.reduce((n, p) => n + p.quantity, 0),
    valueCents: active.reduce((n, p) => n + p.priceCents * p.quantity, 0),
    lowStock: active.filter(
      (p) =>
        p.status === "available" &&
        p.stockAlertEnabled &&
        p.quantity <= p.minStock,
    ).length,
  };
}
