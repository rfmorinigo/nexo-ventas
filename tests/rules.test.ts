import test from "node:test";
import assert from "node:assert/strict";
import {
  parseProduct,
  stockSummary,
  available,
} from "../src/modules/inventory/rules";
import { parseOrder, priceOrder } from "../src/modules/orders/rules";
import { AppError } from "../src/shared/errors";
import type { Product } from "../src/shared/contracts";
const product: Product = {
  id: "p1",
  sku: "NB-1",
  name: "ThinkPad",
  category: "Notebooks",
  brand: "Lenovo",
  specs: "16 GB",
  condition: "Usado",
  location: "A",
  priceCents: 10000,
  quantity: 2,
  minStock: 1,
  status: "available",
  version: 1,
  isDemo: false,
  createdAt: "",
  updatedAt: "",
};
const order = {
  customer: "Cliente",
  contact: "1234",
  notes: "",
  idempotencyKey: "key-1",
  items: [{ productId: "p1", quantity: 1 }],
};

test("validates and normalizes SKU and text", () =>
  assert.equal(parseProduct({ ...product, sku: " nb-1 " }).sku, "NB-1"));
test("rejects negative inventory", () =>
  assert.throws(() => parseProduct({ ...product, quantity: -1 }), AppError));
test("rejects fractional units", () =>
  assert.throws(() => parseProduct({ ...product, quantity: 1.5 }), AppError));
test("requires positive integer cents", () => {
  for (const priceCents of [0, -1, 1.2, NaN, Infinity])
    assert.throws(() => parseProduct({ ...product, priceCents }), AppError);
});
test("rejects invalid categories and states", () => {
  assert.throws(() => parseProduct({ ...product, category: "X" }));
  assert.throws(() => parseProduct({ ...product, status: "X" }));
});
test("summary excludes archived references", () =>
  assert.deepEqual(
    stockSummary([product, { ...product, id: "p2", status: "archived" }]),
    { references: 1, units: 2, valueCents: 20000, lowStock: 0 },
  ));
test("stock threshold includes zero", () =>
  assert.equal(
    stockSummary([{ ...product, quantity: 0, stockAlertEnabled: true }])
      .lowStock,
    1,
  ));
test("only sellable stock is available", () => {
  assert.equal(available(product), true);
  assert.equal(available({ ...product, status: "service" }), false);
  assert.equal(available({ ...product, quantity: 0 }), false);
});
test("cart requires lines and a contact", () => {
  assert.throws(() => parseOrder({ ...order, items: [] }));
  assert.throws(() => parseOrder({ ...order, contact: "" }));
});
test("cart rejects negative, fractional and repeated items", () => {
  assert.throws(() =>
    parseOrder({ ...order, items: [{ productId: "p1", quantity: 0 }] }),
  );
  assert.throws(() =>
    parseOrder({ ...order, items: [{ productId: "p1", quantity: 1.5 }] }),
  );
  assert.throws(() =>
    parseOrder({ ...order, items: [...order.items, ...order.items] }),
  );
});
test("prices come from the inventory, not client input", () =>
  assert.equal(
    priceOrder(
      parseOrder({
        ...order,
        items: [{ productId: "p1", quantity: 1, priceCents: 1 }],
      }).items,
      [product],
    )[0].priceCents,
    10000,
  ));
test("stale stock and service products cannot be ordered", () => {
  assert.throws(() =>
    priceOrder([{ productId: "p1", quantity: 3 }], [product]),
  );
  assert.throws(() =>
    priceOrder(order.items, [{ ...product, status: "service" }]),
  );
});

test("stock alerts are opt in even for a single or exhausted computer", () => {
  assert.equal(stockSummary([{ ...product, quantity: 0 }]).lowStock, 0);
  assert.equal(
    stockSummary([{ ...product, quantity: 1, stockAlertEnabled: true }])
      .lowStock,
    1,
  );
});
