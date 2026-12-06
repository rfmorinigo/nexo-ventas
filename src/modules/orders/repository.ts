import { rows } from "../../infrastructure/database";
import type { Order, OrderItem, Actor } from "../../shared/contracts";
export async function listOrders(actor: Actor): Promise<Order[]> {
  const orders = await rows<Order>(
    `SELECT o.id,o.number,o.user_id,o.customer,o.contact,o.notes,o.total_cents,o.created_at,o.updated_at,CASE WHEN m.fulfillment='cancelled' THEN 'cancelled' ELSE o.status END AS status FROM orders o LEFT JOIN order_meta m ON m.order_id=o.id ${actor.role !== "reseller" ? "" : "WHERE o.user_id=? OR m.reseller_member_id=?"} ORDER BY o.created_at DESC LIMIT 200`,
    ...(actor.role !== "reseller" ? [] : [actor.userId, actor.memberId]),
  );
  if (!orders.length) return [];
  const items = await rows<OrderItem>(
    `SELECT id,order_id,product_id,name,sku,quantity,price_cents FROM order_items WHERE order_id IN (${orders.map(() => "?").join(",")})`,
    ...orders.map((o) => o.id),
  );
  return orders.map((o) => ({
    ...o,
    items: items.filter((i) => i.orderId === o.id),
  }));
}
