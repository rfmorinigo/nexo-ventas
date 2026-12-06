import { rows } from "../../infrastructure/database";
export const qualifiedPredicate =
  "o.status='confirmed' AND om.channel!='wholesale' AND om.verified AND om.payment_status='paid' AND om.fulfillment='delivered' AND om.eligible_at<=? AND NOT EXISTS (SELECT 1 FROM return_requests rr WHERE rr.order_id=o.id AND rr.status!='rejected')";
export async function qualifiedSalesByUser() {
  const records = await rows<{ userId: string; sales: number }>(
    `SELECT COALESCE(m.user_id,m.id) AS user_id,COUNT(*) AS sales FROM order_meta om JOIN orders o ON o.id=om.order_id JOIN members m ON m.id=om.reseller_member_id WHERE ${qualifiedPredicate} AND m.role='reseller' AND m.id!='test-reseller' GROUP BY m.id`,
    new Date().toISOString(),
  );
  return new Map(records.map((r) => [r.userId, r.sales]));
}
