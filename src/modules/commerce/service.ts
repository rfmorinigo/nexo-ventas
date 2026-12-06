import { database, rows, id, now } from "../../infrastructure/database";
import type { Actor, Order } from "../../shared/contracts";
import { owner } from "../identity/service";
import { credentialStatement, username, rateLimit } from "../identity/auth";
import { activityStatement } from "../activity/repository";
import { listProducts } from "../inventory/repository";
import { parseOrder, priceOrder } from "../orders/rules";
import { assert } from "../../shared/errors";
import { getRules, eligibility } from "./repository";
import { text, parseRules, amountAtRate } from "./rules";
const env = process.env;
import { publicSpecs } from "../../shared/hardware";
const notice = (
  key: string,
  title: string,
  detail: string,
  target = "orders",
  recipient: string | null = null,
) =>
  database()
    .prepare(
      "INSERT INTO notifications (id,order_id,title,detail,created_at,target,recipient_member_id) VALUES (?,?,?,?,?,?,?)",
    )
    .bind(id(), key, title, detail, now(), target, recipient);
export async function publicGuard(
  req: Request,
  route: string,
  input: Record<string, unknown>,
) {
  assert(!input.website, "No se pudo enviar el formulario.");
  await rateLimit(
    `public:${route}:${req.headers.get("cf-connecting-ip") ?? "local"}`,
    30,
  );
}
export async function storefront() {
  const products = (await listProducts())
    .filter((p) => p.status === "available" && p.quantity > 0 && !p.isDemo)
    .map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      sku: p.sku,
      category: p.category,
      condition: p.condition,
      quantity: p.quantity,
      priceCents: p.priceCents,
      specs: p.equipment ? publicSpecs(p.equipment) : p.specs,
    }));
  const rule = await getRules();
  return {
    products,
    commissionPercent: rule.commissionBps / 100,
    onlinePayment: !!(
      env.MP_ACCESS_TOKEN &&
      env.MP_WEBHOOK_SECRET &&
      env.PUBLIC_ORIGIN
    ),
    mercadoEnvios: false,
  };
}
export async function checkout(
  input: Record<string, unknown>,
  actor: Actor | null = null,
) {
  const parsed = parseOrder(input),
    email = text(input.email, 150, "el email").toLowerCase();
  assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Email inválido.");
  const channel = input.mode === "wholesale" ? "wholesale" : "retail";
  assert(
    input.mode === undefined ||
      ["retail", "wholesale"].includes(String(input.mode)),
    "Modalidad inválida.",
  );
  if (channel === "wholesale") {
    assert(
      actor?.role === "reseller" && !actor.mustChangePassword,
      "Ingresá y completá tu cambio de contraseña.",
      403,
    );
    assert(
      (await eligibility(actor.memberId)).eligible,
      "El precio comercial requiere trayectoria y aprobación de un dueño.",
      403,
    );
  }
  assert(
    ["coordinate", "pickup"].includes(String(input.deliveryMethod)),
    "Elegí cómo coordinar la entrega.",
  );
  assert(
    ["coordinate", "mercadopago"].includes(String(input.paymentMethod)),
    "Elegí cómo pagar.",
  );
  if (input.paymentMethod === "mercadopago")
    assert(
      env.MP_ACCESS_TOKEN && env.MP_WEBHOOK_SECRET && env.PUBLIC_ORIGIN,
      "El pago online todavía no está habilitado.",
      503,
    );
  const scope =
    actor && channel === "wholesale" ? actor.userId : `guest:${email}`;
  const existing = (
    await rows<Order & { purchaseCode: string }>(
      "SELECT o.*,m.purchase_code FROM orders o JOIN order_meta m ON m.order_id=o.id WHERE o.user_id=? AND o.idempotency_key=?",
      scope,
      parsed.idempotencyKey,
    )
  )[0];
  if (existing)
    return {
      id: existing.id,
      code: existing.purchaseCode,
      totalCents: existing.totalCents,
    };
  const rule = await getRules();
  let resellerId: string | null =
    channel === "wholesale" ? actor!.memberId : null;
  if (channel === "retail" && input.referral) {
    const ref = text(input.referral, 150, "el código del revendedor");
    const m = await database()
      .prepare(
        "SELECT m.id,m.email FROM members m LEFT JOIN reseller_profiles p ON p.member_id=m.id WHERE (m.id=? OR m.email=?) AND m.role='reseller' AND m.id!='test-reseller' AND NOT COALESCE(p.suspended,false)",
      )
      .bind(ref, ref)
      .first<{ id: string; email: string }>();
    assert(m, "El código de revendedor no está activo.");
    assert(
      m.email.toLowerCase() !== email,
      "Las compras personales no generan comisión.",
    );
    assert(
      m.id !== actor?.memberId,
      "Las compras personales no generan comisión.",
    );
    resellerId = m.id;
  }
  const lines = priceOrder(
    parsed.items,
    (await listProducts()).filter((p) => !p.isDemo),
  );
  const discount = channel === "wholesale" ? rule.wholesaleDiscountBps : 0;
  const priced = lines.map((l) => ({
    ...l,
    priceCents: l.priceCents - amountAtRate(l.priceCents, discount),
  }));
  const total = priced.reduce((sum, l) => sum + l.priceCents * l.quantity, 0);
  assert(Number.isSafeInteger(total) && total > 0, "Importe inválido.");
  const key = id(),
    at = now(),
    code = `NX-${id().replaceAll("-", "").toUpperCase()}`;
  await database().batch([
    database()
      .prepare(
        "INSERT INTO orders (id,user_id,customer,contact,notes,total_cents,idempotency_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
      )
      .bind(
        key,
        scope,
        parsed.customer,
        parsed.contact,
        parsed.notes,
        total,
        parsed.idempotencyKey,
        at,
        at,
      ),
    ...priced.map((l) =>
      database()
        .prepare(
          "INSERT INTO order_items (id,order_id,product_id,name,sku,quantity,price_cents) VALUES (?,?,?,?,?,?,?)",
        )
        .bind(id(), key, l.productId, l.name, l.sku, l.quantity, l.priceCents),
    ),
    database()
      .prepare(
        "INSERT INTO order_meta (order_id,channel,email,purchase_code,reseller_member_id,commission_bps,commission_cents,hold_days,discount_bps,payment_method,delivery_method,delivery_address) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      )
      .bind(
        key,
        channel,
        email,
        code,
        resellerId,
        resellerId && channel === "retail" ? rule.commissionBps : 0,
        resellerId && channel === "retail"
          ? amountAtRate(total, rule.commissionBps)
          : 0,
        rule.holdDays,
        discount,
        input.paymentMethod,
        input.deliveryMethod,
        text(input.deliveryAddress ?? "", 300, "la dirección", false),
      ),
    notice(
      `retail:${key}`,
      channel === "wholesale"
        ? "Solicitud a precio comercial"
        : "Nueva compra en la tienda",
      `${parsed.customer} · ${email}`,
      "commerce",
    ),
  ]);
  return { id: key, code, totalCents: total };
}
export async function lookup(input: Record<string, unknown>) {
  const code = text(input.code, 100, "el código de compra"),
    email = text(input.email, 150, "el email").toLowerCase();
  const order = (
    await rows<Record<string, unknown>>(
      "SELECT o.id,o.number,o.customer,o.total_cents,o.status,o.created_at,m.* FROM orders o JOIN order_meta m ON m.order_id=o.id WHERE m.purchase_code=? AND m.email=?",
      code,
      email,
    )
  )[0];
  assert(order, "No encontramos una compra con esos datos.", 404);
  return order;
}
export async function tracking(input: Record<string, unknown>) {
  const o = await lookup(input);
  const items = await rows(
    "SELECT product_id,name,quantity,price_cents FROM order_items WHERE order_id=?",
    o.orderId,
  );
  const r = await database()
    .prepare("SELECT status,owner_note FROM return_requests WHERE order_id=?")
    .bind(o.orderId)
    .first();
  return {
    number: o.number,
    totalCents: o.totalCents,
    status: o.status,
    paymentStatus: o.paymentStatus,
    fulfillment: o.fulfillment,
    deliveryMethod: o.deliveryMethod,
    items,
    returnRequest: r,
    canPay:
      o.status === "confirmed" &&
      o.paymentStatus === "unpaid" &&
      o.fulfillment !== "cancelled" &&
      o.paymentMethod === "mercadopago",
    canReturn: o.fulfillment === "delivered" && !r,
  };
}
export async function applyReseller(input: Record<string, unknown>) {
  const name = text(input.name, 80, "el nombre"),
    handle = username(input.username),
    contact = text(input.contact, 150, "el contacto"),
    experience = text(input.experience ?? "", 600, "tu experiencia", false),
    key = id();
  assert(
    !(await database()
      .prepare("SELECT id FROM members WHERE email=?")
      .bind(handle)
      .first()),
    "Ese usuario ya está registrado.",
  );
  await database().batch([
    database()
      .prepare(
        "INSERT INTO applications (id,name,username,contact,experience,created_at) VALUES (?,?,?,?,?,?)",
      )
      .bind(key, name, handle, contact, experience, now()),
    notice(
      `application:${key}`,
      "Nueva postulación de revendedor",
      name,
      "applications",
    ),
  ]);
  return { ok: true };
}
export async function decideApplication(
  actor: Actor,
  key: string,
  input: Record<string, unknown>,
) {
  owner(actor);
  assert(
    ["approved", "rejected"].includes(String(input.status)),
    "Decisión inválida.",
  );
  const app = await database()
    .prepare("SELECT * FROM applications WHERE id=? AND status='pending'")
    .bind(key)
    .first<{ name: string; username: string }>();
  assert(app, "La postulación ya fue procesada.", 409);
  const stmts = [
    database()
      .prepare(
        "UPDATE applications SET status=? WHERE id=? AND status='pending' RETURNING id",
      )
      .bind(input.status, key)
      .expectChange("La postulación ya fue procesada."),
  ];
  if (input.status === "approved") {
    const member = id();
    stmts.push(
      database()
        .prepare(
          "INSERT INTO members (id,user_id,email,name,role,created_at) VALUES (?,?,?,?,'reseller',?)",
        )
        .bind(member, member, app.username, app.name, now()),
      await credentialStatement(member, input.password),
    );
  }
  // A conditional update plus a unique username protects concurrent approvals.
  const result = await database().batch(stmts);
  assert(result[0].results.length, "La postulación ya fue procesada.", 409);
}
export async function saveRules(actor: Actor, input: Record<string, unknown>) {
  assert(
    actor.role === "admin",
    "Solo el administrador modifica las reglas comerciales.",
    403,
  );
  const r = parseRules(input);
  const result = await database().batch([
    database()
      .prepare(
        "UPDATE business_rules SET commission_bps=?,wholesale_discount_bps=?,qualifying_sales=?,hold_days=?,wholesale_enabled=?,bronze_sales=?,silver_sales=?,gold_sales=?,version=version+1 WHERE id=1 AND version=? RETURNING id",
      )
      .bind(
        r.commissionBps,
        r.wholesaleDiscountBps,
        r.qualifyingSales,
        r.holdDays,
        r.wholesaleEnabled,
        r.bronzeSales,
        r.silverSales,
        r.goldSales,
        r.version,
      )
      .expectChange("Las reglas cambiaron."),
    database()
      .prepare(
        "INSERT INTO activity (id,actor_id,actor_name,action,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)",
      )
      .bind(
        id(),
        actor.userId,
        actor.name,
        "Reglas comerciales actualizadas",
        "business-rules",
        `Comisión ${r.commissionBps / 100}% · descuento ${r.wholesaleDiscountBps / 100}%`,
        now(),
      ),
  ]);
  assert(
    result[0].results.length,
    "Las reglas cambiaron. Actualizá y volvé a intentar.",
    409,
  );
}
export async function saveProfile(
  actor: Actor,
  memberId: string,
  input: Record<string, unknown>,
) {
  owner(actor);
  assert(
    typeof input.wholesaleApproved === "boolean" &&
      typeof input.suspended === "boolean",
    "Permisos inválidos.",
  );
  assert(
    await database()
      .prepare(
        "SELECT id FROM members WHERE id=? AND role='reseller' AND id!='test-reseller'",
      )
      .bind(memberId)
      .first(),
    "Revendedor inexistente.",
    404,
  );
  await database().batch([
    database()
      .prepare(
        "INSERT INTO reseller_profiles(member_id,wholesale_approved,suspended) VALUES(?,?,?) ON CONFLICT(member_id) DO UPDATE SET wholesale_approved=excluded.wholesale_approved,suspended=excluded.suspended",
      )
      .bind(memberId, input.wholesaleApproved, input.suspended),
    ...(input.suspended
      ? [
          database()
            .prepare("DELETE FROM sessions WHERE member_id=?")
            .bind(memberId),
        ]
      : []),
  ]);
}
export async function orderAction(
  actor: Actor,
  key: string,
  input: Record<string, unknown>,
) {
  owner(actor);
  const o = (
    await rows<Record<string, unknown>>(
      "SELECT m.*,o.status FROM order_meta m JOIN orders o ON o.id=m.order_id WHERE m.order_id=?",
      key,
    )
  )[0];
  assert(o, "Compra inexistente.", 404);
  assert(
    Number.isSafeInteger(input.version) && input.version === o.version,
    "La compra cambió. Actualizá antes de continuar.",
    409,
  );
  const action = input.action;
  const at = now();
  let sql = "",
    args: unknown[] = [];
  if (action === "confirm") {
    assert(
      o.status === "pending" && o.fulfillment !== "cancelled",
      "La compra ya fue procesada.",
      409,
    );
    const result = await database().batch([
      database()
        .prepare(
          "UPDATE orders SET status='confirmed',updated_at=? WHERE id=? AND status='pending' RETURNING id",
        )
        .bind(at, key)
        .expectChange("La compra ya fue procesada."),
      database()
        .prepare(
          "UPDATE order_meta SET version=version+1 WHERE order_id=? AND version=? RETURNING order_id",
        )
        .bind(key, input.version)
        .expectChange("La compra cambió."),
      database()
        .prepare(
          "INSERT INTO activity (id,actor_id,actor_name,action,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)",
        )
        .bind(
          id(),
          actor.userId,
          actor.name,
          "Disponibilidad confirmada",
          key,
          "Stock asignado a la compra",
          at,
        ),
    ]);
    assert(result[0].results.length, "La compra ya fue procesada.", 409);
    return;
  }
  if (action === "paid") {
    assert(
      o.status === "confirmed" &&
        o.fulfillment !== "cancelled" &&
        o.paymentStatus === "unpaid",
      "Primero confirmá el stock de una compra pendiente de pago.",
    );
    assert(
      o.paymentMethod !== "mercadopago",
      "Mercado Pago confirma sus cobros automáticamente; no se aceptan capturas como prueba.",
    );
    sql = "payment_status='paid'";
  }
  if (action === "deliver") {
    assert(
      o.status === "confirmed" &&
        o.paymentStatus === "paid" &&
        o.fulfillment === "pending",
      "La compra debe estar confirmada y pagada.",
    );
    sql = "fulfillment='delivered',delivered_at=?,eligible_at=?";
    args = [
      at,
      new Date(Date.now() + Number(o.holdDays) * 86400000).toISOString(),
    ];
  }
  if (action === "verify") {
    assert(
      o.fulfillment === "delivered" && o.channel !== "wholesale",
      "Verificá una venta entregada a un cliente real.",
    );
    sql = "verified=true";
  }
  if (action === "cancel") {
    assert(
      o.paymentStatus === "unpaid" &&
        o.fulfillment === "pending" &&
        !o.paymentLink,
      "Solo se pueden cancelar compras sin pago y sin entrega.",
    );
    sql = "fulfillment='cancelled'";
  }
  if (action === "payout") {
    const ref = text(
      input.reference,
      150,
      "la referencia del pago de comisión",
    );
    sql = "commission_paid_at=?,payout_reference=?";
    args = [at, ref];
    assert(
      o.channel !== "wholesale" && Number(o.commissionCents) > 0,
      "Esta compra no genera comisión.",
    );
  }
  assert(sql, "Acción inválida.");
  const guard =
    action === "payout"
      ? " AND verified AND payment_status='paid' AND fulfillment='delivered' AND eligible_at<=? AND commission_paid_at IS NULL AND NOT EXISTS (SELECT 1 FROM return_requests WHERE order_id=order_meta.order_id AND status!='rejected')"
      : "";
  const result = await database().batch([
    database()
      .prepare(
        `UPDATE order_meta SET ${sql},version=version+1 WHERE order_id=? AND version=?${guard} RETURNING order_id`,
      )
      .bind(...args, key, input.version, ...(action === "payout" ? [at] : []))
      .expectChange("La operación cambió o aún no está habilitada."),
    activityStatement(
      actor,
      "Gestión de compra",
      key,
      (
        {
          paid: "Pago registrado",
          deliver: "Entrega registrada",
          verify: "Venta real verificada",
          cancel: "Compra cancelada",
          payout: "Comisión pagada registrada",
        } as Record<string, string>
      )[String(action)] ?? String(action),
    ),
  ]);
  assert(
    result[0].results.length,
    "La operación no está habilitada o fue modificada por otra persona.",
    409,
  );
}
export async function requestReturn(input: Record<string, unknown>) {
  const o = await lookup(input);
  assert(
    o.fulfillment === "delivered" && o.paymentStatus === "paid",
    "La devolución corresponde a una compra entregada.",
    409,
  );
  const reason = text(input.reason, 1000, "el motivo"),
    key = id(),
    at = now();
  const stmts = [
    database()
      .prepare(
        "INSERT INTO return_requests (id,order_id,reason,created_at,updated_at) VALUES (?,?,?,?,?)",
      )
      .bind(key, o.orderId, reason, at, at),
    notice(
      `return:${key}`,
      "Nueva solicitud de devolución",
      `Compra #${o.number}`,
      "returns",
    ),
  ];
  if (o.resellerMemberId)
    stmts.push(
      notice(
        `return-reseller:${key}`,
        "Devolución de una venta tuya",
        `Compra #${o.number}`,
        "returns",
        String(o.resellerMemberId),
      ),
    );
  await database().batch(stmts);
  return { ok: true };
}
export async function returnAction(
  actor: Actor,
  key: string,
  input: Record<string, unknown>,
) {
  owner(actor);
  const r = await database()
    .prepare("SELECT * FROM return_requests WHERE id=?")
    .bind(key)
    .first<{ status: string; order_id: string }>();
  assert(r, "Devolución inexistente.", 404);
  const next = String(input.status);
  const allowed: Record<string, string[]> = {
    pending: ["approved", "rejected"],
    approved: ["received"],
    received: ["refunded"],
  };
  assert(
    allowed[r.status]?.includes(next),
    "Transición de devolución inválida.",
    409,
  );
  const ref =
    next === "refunded"
      ? text(input.reference, 150, "la referencia del reintegro realizado")
      : null;
  const result = await database().batch([
    database()
      .prepare(
        "UPDATE return_requests SET status=?,owner_note=?,refund_reference=COALESCE(?,refund_reference),updated_at=? WHERE id=? AND status=? RETURNING id",
      )
      .bind(
        next,
        text(input.note ?? "", 600, "la nota", false),
        ref,
        now(),
        key,
        r.status,
      )
      .expectChange("La devolución cambió."),
    ...(next === "refunded"
      ? [
          database()
            .prepare(
              "UPDATE order_meta SET payment_status='refunded',version=version+1 WHERE order_id=?",
            )
            .bind(r.order_id),
        ]
      : []),
    activityStatement(actor, "Devolución actualizada", r.order_id, next),
  ]);
  assert(
    result[0].results.length,
    "La devolución fue modificada por otra persona.",
    409,
  );
}
