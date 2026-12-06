const env = process.env;
import { database, rows } from "../../infrastructure/database";
import { assert } from "../../shared/errors";
import { lookup } from "./service";
export async function paymentLink(input: Record<string, unknown>) {
  const o = await lookup(input);
  assert(
    o.status === "confirmed" &&
      o.paymentStatus === "unpaid" &&
      o.fulfillment !== "cancelled" &&
      o.paymentMethod === "mercadopago",
    "El pago se habilita después de confirmar disponibilidad.",
    409,
  );
  assert(
    env.MP_ACCESS_TOKEN && env.PUBLIC_ORIGIN && env.MP_WEBHOOK_SECRET,
    "Mercado Pago no está conectado.",
    503,
  );
  if (o.paymentLink) return { url: o.paymentLink };
  const origin = new URL(env.PUBLIC_ORIGIN);
  assert(
    origin.protocol === "https:",
    "El cobro requiere un dominio HTTPS.",
    503,
  );
  const items = await rows<{
    productId: string;
    name: string;
    quantity: number;
    priceCents: number;
  }>(
    "SELECT product_id,name,quantity,price_cents FROM order_items WHERE order_id=?",
    o.orderId,
  );
  const result = await fetch(
    "https://api.mercadopago.com/checkout/preferences",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": `nexo-${o.orderId}`,
      },
      body: JSON.stringify({
        items: items.map((i) => ({
          id: i.productId,
          title: i.name,
          quantity: i.quantity,
          currency_id: "ARS",
          unit_price: i.priceCents / 100,
        })),
        payer: { email: o.email },
        external_reference: o.orderId,
        notification_url: `${origin.origin}/api/payments/webhook`,
        back_urls: {
          success: `${origin.origin}/?pago=recibido`,
          failure: `${origin.origin}/?pago=pendiente`,
          pending: `${origin.origin}/?pago=pendiente`,
        },
        auto_return: "approved",
      }),
    },
  );
  assert(
    result.ok,
    "No se pudo abrir Mercado Pago. Tu compra sigue guardada para reintentar.",
    502,
  );
  const data = (await result.json()) as { init_point: string };
  const url = new URL(data.init_point);
  assert(
    url.protocol === "https:" &&
      /(^|\.)mercadopago\.(com|com\.ar)$/.test(url.hostname),
    "Respuesta de cobro inválida.",
    502,
  );
  await database()
    .prepare(
      "UPDATE order_meta SET payment_link=? WHERE order_id=? AND payment_link IS NULL",
    )
    .bind(url.href, o.orderId)
    .run();
  return { url: url.href };
}
export async function paymentWebhook(req: Request) {
  assert(
    env.MP_WEBHOOK_SECRET && env.MP_ACCESS_TOKEN,
    "Cobros no configurados.",
    503,
  );
  const url = new URL(req.url),
    paymentId = url.searchParams.get("data.id"),
    requestId = req.headers.get("x-request-id");
  const signature: Record<string, string> = Object.fromEntries(
    (req.headers.get("x-signature") ?? "")
      .split(",")
      .map((s) => s.trim().split("=")),
  );
  assert(
    paymentId &&
      /^[a-zA-Z0-9-]+$/.test(paymentId) &&
      requestId &&
      signature.ts &&
      /^[a-f0-9]{64}$/.test(signature.v1 ?? ""),
    "Notificación sin firma válida.",
    401,
  );
  const stamp = Number(signature.ts);
  assert(
    Number.isFinite(stamp) &&
      Math.abs(Date.now() - (stamp > 1e12 ? stamp : stamp * 1000)) < 5 * 60000,
    "Notificación vencida.",
    401,
  );
  const message = `id:${paymentId.toLowerCase()};request-id:${requestId};ts:${signature.ts};`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.MP_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = new Uint8Array(
    signature.v1.match(/../g)!.map((s: string) => parseInt(s, 16)),
  );
  assert(
    await crypto.subtle.verify(
      "HMAC",
      key,
      bytes,
      new TextEncoder().encode(message),
    ),
    "Firma de notificación inválida.",
    401,
  );
  const result = await fetch(
    `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
    { headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` } },
  );
  assert(
    result.ok,
    "No se pudo verificar el pago. Se requiere reintento.",
    502,
  );
  const p = (await result.json()) as {
    id: number;
    external_reference: string;
    currency_id: string;
    transaction_amount: number;
    transaction_amount_refunded?: number;
    status: string;
  };
  assert(String(p.id) === paymentId, "Identificador de pago inválido.", 400);
  const order = await database()
    .prepare(
      "SELECT o.total_cents,o.status,m.fulfillment,m.payment_status,m.payment_id FROM orders o JOIN order_meta m ON m.order_id=o.id WHERE o.id=? AND m.payment_method='mercadopago'",
    )
    .bind(p.external_reference)
    .first<{
      total_cents: number;
      status: string;
      fulfillment: string;
      payment_status: string;
      payment_id: string | null;
    }>();
  assert(
    order &&
      p.currency_id === "ARS" &&
      Math.round(p.transaction_amount * 100) === order.total_cents,
    "El pago no coincide con la compra.",
    400,
  );
  assert(
    !order.payment_id || order.payment_id === paymentId,
    "La compra tiene otro pago asociado. Requiere revisión.",
    409,
  );
  const status =
    Number(p.transaction_amount_refunded ?? 0) > 0
      ? "refunded"
      : p.status === "approved"
        ? "paid"
        : p.status === "refunded"
          ? "refunded"
          : p.status === "charged_back"
            ? "charged_back"
            : null;
  if (status) {
    assert(
      order.status === "confirmed" && order.fulfillment !== "cancelled",
      "Pago recibido para una compra no disponible: requiere revisión y eventual reintegro.",
      409,
    );
    await database()
      .prepare(
        "UPDATE order_meta SET payment_status=?,payment_id=?,version=version+1 WHERE order_id=? AND (payment_id IS NULL OR payment_id=?) AND NOT (payment_status IN ('refunded','charged_back') AND ?='paid')",
      )
      .bind(status, paymentId, p.external_reference, paymentId, status)
      .run();
  }
  return Response.json({ ok: true });
}
