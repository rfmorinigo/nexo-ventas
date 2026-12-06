import test from "node:test";
import assert from "node:assert/strict";
import { testRuntime } from "./api-runtime";
import { seedWorkshop } from "../src/modules/inventory/fixtures";
import {
  orderAction,
  requestReturn,
  returnAction,
} from "../src/modules/commerce/service";
import { createOrder } from "../src/modules/orders/service";
import { rows } from "../src/infrastructure/database";
import { dashboard } from "../src/modules/indicators/service";
import type { Actor } from "../src/shared/contracts";
test("Las unidades físicas, los costos y los indicadores reflejan la venta de muestra", async () => {
  const runtime = await testRuntime("setup-demo-test");
  process.env.NEXO_DEMO = "1";
  try {
    const users = {
      "admin.demo": "clave-admin-de-prueba",
      "dueno.demo": "clave-dueno-de-prueba",
      "revendedor.demo": "clave-de-revendedor",
    };
    await seedWorkshop(users);
    await seedWorkshop(users);
    const actor: Actor = {
      memberId: "demo-admin",
      userId: "demo-admin",
      name: "Admin",
      email: "admin.demo",
      role: "admin",
    };
    const d = await dashboard(actor);
    assert.equal(d.available, 2);
    assert.equal(d.workshop, 1);
    assert.equal(d.periods.all.saleCount, 1);
    assert.equal(d.periods.all.knownCostCents, 31000000);
    assert.equal(d.periods.all.revenueCents, 48000000);
    const [sold] = await rows<{
      orderId: string;
      purchaseCode: string;
      email: string;
      unitId: string;
    }>(
      `SELECT m.order_id,m.email,m.purchase_code,a.unit_id FROM order_meta m JOIN unit_assignments a ON a.order_id=m.order_id WHERE m.fulfillment='delivered'`,
    );
    await requestReturn({
      code: sold.purchaseCode,
      email: sold.email,
      reason: "Falla de batería",
    });
    const [rr] = await rows<{ id: string }>(
      "SELECT id FROM return_requests WHERE order_id=?",
      sold.orderId,
    );
    for (const status of ["approved", "received"])
      await returnAction(actor, rr.id, { status });
    assert.equal(
      (
        await rows<{ state: string }>(
          "SELECT state FROM inventory_units WHERE id=?",
          sold.unitId,
        )
      )[0].state,
      "service",
    );
    const afterReturn = await dashboard(actor);
    assert.equal(afterReturn.periods.all.saleCount, 0);
    assert.equal(afterReturn.workshop, 2);
    const seller = {
      ...actor,
      role: "reseller" as const,
      memberId: "demo-seller",
      userId: "demo-seller",
    };
    const [pc] = await rows<{ id: string }>(
      "SELECT id FROM products WHERE sku='MUESTRA-PC'",
    );
    const attempts = await Promise.all(
      ["cliente-uno", "cliente-dos"].map((idempotencyKey) =>
        createOrder(seller, {
          customer: "Cliente de ensayo",
          contact: "venta@example.test",
          email: "venta@example.test",
          notes: "",
          items: [{ productId: pc.id, quantity: 1 }],
          idempotencyKey,
        }),
      ),
    );
    const result = await Promise.allSettled(
      attempts.map((id) =>
        orderAction(actor, id, { action: "confirm", version: 1 }),
      ),
    );
    assert.deepEqual(result.map((r) => r.status).sort(), [
      "fulfilled",
      "rejected",
    ]);
    const winner = attempts[result.findIndex((r) => r.status === "fulfilled")];
    await orderAction(actor, winner, { action: "cancel", version: 2 });
    await assert.rejects(() =>
      orderAction(actor, winner, { action: "cancel", version: 2 }),
    );
    assert.equal(
      (
        await rows<{ quantity: number }>(
          "SELECT quantity FROM products WHERE id=?",
          pc.id,
        )
      )[0].quantity,
      1,
    );
    await assert.rejects(() => dashboard({ ...actor, role: "reseller" }));
  } finally {
    await runtime.dispose();
  }
});
