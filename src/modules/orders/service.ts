import { getRules } from "../commerce/repository";
import { amountAtRate } from "../commerce/rules";
import type { Actor, Order } from "../../shared/contracts";
import { assert } from "../../shared/errors";
import { database, rows, id, now } from "../../infrastructure/database";
import { listProducts } from "../inventory/repository";
import { activityStatement } from "../activity/repository";
import { parseOrder, priceOrder } from "./rules";
import { owner } from "../identity/service";
export async function createOrder(actor: Actor, input: unknown) {
  assert(
    actor.role === "reseller",
    "Las solicitudes de venta las generan los revendedores.",
    403,
  );
  const profile = await database()
    .prepare("SELECT suspended FROM reseller_profiles WHERE member_id=?")
    .bind(actor.memberId)
    .first<{ suspended: number }>();
  assert(!profile?.suspended, "Tu cuenta de revendedor está suspendida.", 403);
  const rule = await getRules();
  const v = parseOrder(input);
  const email = String((input as { email?: string }).email ?? v.contact)
    .trim()
    .toLowerCase();
  assert(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    "Agregá el email del cliente para el seguimiento de su compra.",
  );
  const purchaseCode = `NX-${id().replaceAll("-", "").toUpperCase()}`;
  const existing = (
    await rows<Order>(
      "SELECT * FROM orders WHERE user_id=? AND idempotency_key=?",
      actor.userId,
      v.idempotencyKey,
    )
  )[0];
  if (existing) return existing.id;
  const lines = priceOrder(v.items, await listProducts()),
    key = id(),
    at = now();
  const total = lines.reduce((n, i) => n + i.quantity * i.priceCents, 0);
  assert(Number.isSafeInteger(total), "El total excede el máximo permitido.");
  await database().batch([
    database()
      .prepare(
        "INSERT INTO orders (id,user_id,customer,contact,notes,status,total_cents,idempotency_key,created_at,updated_at) VALUES (?,?,?,?,?,'pending',?,?,?,?)",
      )
      .bind(
        key,
        actor.userId,
        v.customer,
        v.contact,
        v.notes,
        total,
        v.idempotencyKey,
        at,
        at,
      ),
    database()
      .prepare(
        "INSERT INTO order_meta (order_id,channel,reseller_member_id,commission_bps,commission_cents,hold_days,email,purchase_code) VALUES (?,'reseller_request',?,?,?,?,?,?)",
      )
      .bind(
        key,
        actor.memberId,
        rule.commissionBps,
        amountAtRate(total, rule.commissionBps),
        rule.holdDays,
        email,
        purchaseCode,
      ),
    ...lines.map((l) =>
      database()
        .prepare(
          "INSERT INTO order_items (id,order_id,product_id,name,sku,quantity,price_cents) VALUES (?,?,?,?,?,?,?)",
        )
        .bind(id(), key, l.productId, l.name, l.sku, l.quantity, l.priceCents),
    ),
    database()
      .prepare(
        "INSERT INTO notifications (id,order_id,title,detail,created_at) VALUES (?,?,?,?,?)",
      )
      .bind(
        id(),
        key,
        "Nueva solicitud de venta",
        `${actor.name} · ${v.customer}`,
        at,
      ),
    activityStatement(
      actor,
      "Solicitud recibida",
      key,
      `${v.customer} · ${lines.length} producto(s)`,
    ),
  ]);
  return key;
}
export async function changeOrder(actor: Actor, key: string, input: unknown) {
  assert(input && typeof input === "object", "Acción inválida.");
  const { status } = input as { status: string };
  assert(status === "confirmed" || status === "cancelled", "Estado inválido.");
  const order = (await rows<Order>("SELECT * FROM orders WHERE id=?", key))[0];
  assert(order, "Solicitud inexistente.", 404);
  const meta = await database()
    .prepare("SELECT fulfillment FROM order_meta WHERE order_id=?")
    .bind(key)
    .first<{ fulfillment: string }>();
  assert(
    meta?.fulfillment !== "cancelled",
    "La compra ya está cancelada.",
    409,
  );
  if (status === "confirmed") owner(actor);
  else
    assert(
      actor.role === "admin" ||
        actor.role === "owner" ||
        order.userId === actor.userId,
      "No tenés permiso sobre esta solicitud.",
      403,
    );
  assert(order.status === "pending", "La solicitud ya fue procesada.", 409);
  // The migration's database trigger validates every line and deducts all stock atomically.
  const result = await database().batch([
    database()
      .prepare(
        "UPDATE orders SET status=?,updated_at=? WHERE id=? AND status='pending' RETURNING id",
      )
      .bind(status, now(), key)
      .expectChange("La solicitud ya fue procesada."),
    database()
      .prepare(
        status === "cancelled"
          ? "UPDATE order_meta SET fulfillment='cancelled',version=version+1 WHERE order_id=?"
          : "UPDATE order_meta SET version=version+1 WHERE order_id=?",
      )
      .bind(key),
    database()
      .prepare(
        "INSERT INTO activity (id,actor_id,actor_name,action,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)",
      )
      .bind(
        id(),
        actor.userId,
        actor.name,
        status === "confirmed" ? "Venta confirmada" : "Solicitud cancelada",
        key,
        `Solicitud #${String(order.number).padStart(4, "0")}`,
        now(),
      ),
  ]);
  assert(result[0].results.length, "La solicitud ya fue procesada.", 409);
}
