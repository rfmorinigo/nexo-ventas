import { database, rows } from "../../infrastructure/database";
import type { InventoryUnit } from "../../shared/units";
import type { Product, ProductInput } from "../../shared/contracts";
export async function listProducts(includeUnits = false) {
  const products = await rows<Product>(
    "SELECT * FROM products ORDER BY created_at DESC, sku",
  );
  if (!includeUnits) return products;
  const groups = new Map<string, InventoryUnit[]>();
  for (const unit of await rows<InventoryUnit>(
    "SELECT * FROM inventory_units ORDER BY asset_tag",
  )) {
    const group = groups.get(unit.productId) ?? [];
    group.push(unit);
    groups.set(unit.productId, group);
  }
  return products.map((p) =>
    p.tracking === "serial" ? { ...p, units: groups.get(p.id) ?? [] } : p,
  );
}
export const findProduct = async (id: string) =>
  (await rows<Product>("SELECT * FROM products WHERE id=?", id))[0];
const columns = [
  "sku",
  "name",
  "category",
  "brand",
  "specs",
  "equipment",
  "stock_alert_enabled",
  "condition",
  "location",
  "price_cents",
  "quantity",
  "tracking",
  "cost_cents",
  "min_stock",
  "status",
];
export const productValues = (p: ProductInput) => [
  p.sku,
  p.name,
  p.category,
  p.brand,
  p.specs,
  p.equipment ? JSON.stringify(p.equipment) : null,
  !!p.stockAlertEnabled,
  p.condition,
  p.location,
  p.priceCents,
  p.tracking === "serial" ? 0 : p.quantity,
  p.tracking ?? "bulk",
  p.costCents ?? null,
  p.minStock,
  p.status,
];
export const insertProductStatement = (
  p: ProductInput,
  id: string,
  at: string,
  isDemo = false,
) =>
  database()
    .prepare(
      `INSERT INTO products (id,${columns.join(",")},version,is_demo,created_at,updated_at) VALUES (${Array(
        columns.length + 5,
      )
        .fill("?")
        .join(",")})`,
    )
    .bind(id, ...productValues(p), 1, isDemo, at, at);
export const updateProductStatement = (
  p: ProductInput,
  id: string,
  version: number,
  at: string,
) =>
  database()
    .prepare(
      `UPDATE products SET ${columns.map((c) => (c === "quantity" && p.tracking === "serial" ? "quantity=quantity+?" : c + "=?")).join(",")},version=version+1,updated_at=? WHERE id=? AND version=? RETURNING id`,
    )
    .bind(...productValues(p), at, id, version)
    .expectChange(
      "Otra persona modificó este producto. Actualizá antes de guardar.",
    );
