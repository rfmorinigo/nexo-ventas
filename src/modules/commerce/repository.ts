import { resellerLevel } from "../../shared/reseller-levels";
import { database, rows } from "../../infrastructure/database";
import type { Actor } from "../../shared/contracts";
import type { BusinessRules } from "./rules";
import { commissionState } from "./rules";
export const getRules = async () =>
  (await rows<BusinessRules>("SELECT * FROM business_rules WHERE id=1"))[0];
export async function eligibility(memberId: string) {
  const rule = await getRules();
  const profile = await database()
    .prepare(
      "SELECT wholesale_approved,suspended FROM reseller_profiles WHERE member_id=?",
    )
    .bind(memberId)
    .first<{ wholesale_approved: number; suspended: number }>();
  const count = await database()
    .prepare(
      `SELECT COUNT(*) AS count FROM order_meta m JOIN orders o ON o.id=m.order_id WHERE m.reseller_member_id=? AND m.channel!='wholesale' AND o.status='confirmed' AND m.verified AND m.payment_status='paid' AND m.fulfillment='delivered' AND m.eligible_at<=? AND NOT EXISTS(SELECT 1 FROM return_requests r WHERE r.order_id=o.id AND r.status!='rejected')`,
    )
    .bind(memberId, new Date().toISOString())
    .first<{ count: number }>();
  return {
    ...resellerLevel(count?.count ?? 0, rule),
    sales: count?.count ?? 0,
    required: rule.qualifyingSales,
    approved: !!profile?.wholesale_approved,
    suspended: !!profile?.suspended,
    enabled: rule.wholesaleEnabled,
    eligible:
      rule.wholesaleEnabled &&
      !!profile?.wholesale_approved &&
      !profile?.suspended &&
      (count?.count ?? 0) >= rule.qualifyingSales,
  };
}
export async function commerceSnapshot(actor: Actor) {
  const manager = actor.role !== "reseller";
  const orders = await rows<Record<string, unknown>>(
    `SELECT o.id,o.number,o.customer,o.contact,o.total_cents,o.status,o.created_at,m.*,r.status AS return_status,me.name AS reseller_name ${manager ? `, (SELECT COALESCE(jsonb_agg(jsonb_build_object('tag',u.asset_tag,'serial',u.serial) ORDER BY u.asset_tag),'[]'::jsonb) FROM unit_assignments ua JOIN inventory_units u ON u.id=ua.unit_id WHERE ua.order_id=o.id) AS assigned_units` : ""} FROM orders o JOIN order_meta m ON m.order_id=o.id LEFT JOIN return_requests r ON r.order_id=o.id LEFT JOIN members me ON me.id=m.reseller_member_id ${manager ? "" : "WHERE m.reseller_member_id=?"} ORDER BY o.created_at DESC LIMIT 200`,
    ...(manager ? [] : [actor.memberId]),
  );
  const gains = await rows<Record<string, unknown>>(
    `SELECT m.*,r.status AS return_status FROM order_meta m LEFT JOIN return_requests r ON r.order_id=m.order_id WHERE m.reseller_member_id IS NOT NULL ${manager ? "" : "AND m.reseller_member_id=?"}`,
    ...(manager ? [] : [actor.memberId]),
  );
  const totals: Record<string, number> = {
    pending: 0,
    available: 0,
    paid: 0,
    blocked: 0,
    void: 0,
    recoverable: 0,
    review: 0,
  };
  for (const g of gains) {
    const state = commissionState(g as never, g.returnStatus as string);
    totals[state] += Number(g.commissionCents);
  }
  return {
    profiles: manager ? await rows("SELECT * FROM reseller_profiles") : [],
    rules: await getRules(),
    orders: orders.map((o) => ({
      ...o,
      commissionState: commissionState(o as never, o.returnStatus as string),
    })),
    gains: totals,
    eligibility:
      actor.role === "reseller" ? await eligibility(actor.memberId) : null,
    applications: manager
      ? await rows(
          "SELECT * FROM applications ORDER BY created_at DESC LIMIT 200",
        )
      : [],
    returns: await rows(
      `SELECT r.*,o.number,o.customer,o.contact,m.reseller_member_id,me.name AS reseller_name FROM return_requests r JOIN orders o ON o.id=r.order_id JOIN order_meta m ON m.order_id=o.id LEFT JOIN members me ON me.id=m.reseller_member_id ${manager ? "" : "WHERE m.reseller_member_id=?"} ORDER BY r.created_at DESC LIMIT 200`,
      ...(manager ? [] : [actor.memberId]),
    ),
  };
}
