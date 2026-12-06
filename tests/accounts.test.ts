import test from "node:test";
import assert from "node:assert/strict";
import { periodStarts } from "../src/modules/orders/periods";
import { parseProduct, available } from "../src/modules/inventory/rules";
const p = {
  sku: "",
  name: "Equipo",
  category: "Notebooks",
  brand: "",
  specs: "",
  condition: "Usado",
  location: "A",
  priceCents: 100,
  quantity: 1,
  minStock: 0,
  status: "available",
};
test("empty SKU and technical specifications are allowed", () =>
  assert.equal(parseProduct(p).sku, ""));
test("catalog excludes archived, workshop and exhausted products", () => {
  for (const patch of [
    { status: "archived" },
    { status: "service" },
    { quantity: 0 },
  ])
    assert.equal(available({ ...p, ...patch } as never), false);
});
test("weeks and months start in Buenos Aires rather than UTC", () =>
  assert.deepEqual(periodStarts(new Date("2026-11-02T01:00:00Z")), {
    week: "2026-10-26T03:00:00.000Z",
    month: "2026-11-01T03:00:00.000Z",
  }));
test("Monday after local midnight starts a new week", () =>
  assert.equal(
    periodStarts(new Date("2026-11-02T03:00:00Z")).week,
    "2026-11-02T03:00:00.000Z",
  ));
test("year changes retain the correct weekly boundary", () =>
  assert.equal(
    periodStarts(new Date("2027-01-01T12:00:00Z")).week,
    "2026-12-28T03:00:00.000Z",
  ));
