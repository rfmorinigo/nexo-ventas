import { assert } from "../../shared/errors";
import type { CartLine, Product } from "../../shared/contracts";
export function parseOrder(value: unknown) {
  assert(!!value && typeof value === "object", "Solicitud inválida.");
  const v = value as Record<string, unknown>;
  for (const [field, max] of [
    ["customer", 100],
    ["contact", 120],
    ["notes", 500],
    ["idempotencyKey", 80],
  ] as const)
    assert(
      typeof v[field] === "string" &&
        (v[field] as string).trim().length <= max &&
        (field === "notes" || (v[field] as string).trim().length > 0),
      `Completá ${field === "customer" ? "el nombre" : field === "contact" ? "el contacto" : field === "notes" ? "las notas" : "la solicitud"}.`,
    );
  assert(
    Array.isArray(v.items) && v.items.length > 0 && v.items.length <= 50,
    "El carrito debe contener entre 1 y 50 productos.",
  );
  const items: CartLine[] = v.items.map((i) => {
    assert(
      i &&
        typeof i.productId === "string" &&
        Number.isSafeInteger(i.quantity) &&
        i.quantity > 0 &&
        i.quantity <= 100000,
      "Cantidad inválida.",
    );
    return { productId: i.productId, quantity: i.quantity };
  });
  assert(
    new Set(items.map((i) => i.productId)).size === items.length,
    "Hay productos duplicados en el carrito.",
  );
  return {
    customer: (v.customer as string).trim(),
    contact: (v.contact as string).trim(),
    notes: (v.notes as string).trim(),
    idempotencyKey: (v.idempotencyKey as string).trim(),
    items,
  };
}
export function priceOrder(lines: CartLine[], products: Product[]) {
  return lines.map((l) => {
    const p = products.find((p) => p.id === l.productId);
    assert(
      p && p.status === "available" && p.quantity >= l.quantity,
      "El stock cambió. Revisá los productos del carrito.",
      409,
    );
    return { ...l, name: p.name, sku: p.sku, priceCents: p.priceCents };
  });
}
