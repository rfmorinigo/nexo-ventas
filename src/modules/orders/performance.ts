import { getRules } from "../commerce/repository";
import { qualifiedSalesByUser } from "./reputation";
import { resellerLevel } from "../../shared/reseller-levels";
import { periodStarts } from "./periods";
import { rows } from "../../infrastructure/database";
import type {
  Actor,
  ResellerPerformance,
  PerformanceTotals,
} from "../../shared/contracts";
import { owner } from "../identity/service";
export async function resellerPerformance(
  actor: Actor,
): Promise<ResellerPerformance[]> {
  owner(actor);
  const start = periodStarts();
  const all = await rows<{
    id: string;
    name: string;
    period: string;
    requests: number;
    sales: number;
    soldCents: number;
    units: number;
  }>(
    `
    WITH periods AS (SELECT 'all' AS period, '' AS since UNION ALL SELECT 'week', ? UNION ALL SELECT 'month', ?),
    sellers AS (SELECT COALESCE(user_id,id) AS id,name FROM members WHERE role='reseller' AND id!='test-reseller'
      UNION SELECT DISTINCT o.user_id,'Revendedor sin acceso' FROM orders o WHERE o.user_id!='nexo-test-reseller' AND o.user_id NOT LIKE 'guest:%' AND NOT EXISTS (SELECT 1 FROM members m WHERE COALESCE(m.user_id,m.id)=o.user_id))
    SELECT s.id,s.name,p.period,
      COALESCE(SUM(CASE WHEN o.created_at>=p.since THEN 1 ELSE 0 END),0) AS requests,
      COALESCE(SUM(CASE WHEN o.status='confirmed' AND COALESCE((SELECT delivered_at FROM order_meta WHERE order_id=o.id),o.updated_at)>=p.since AND (NOT EXISTS(SELECT 1 FROM order_meta om WHERE om.order_id=o.id) OR EXISTS(SELECT 1 FROM order_meta om WHERE om.order_id=o.id AND (om.channel='legacy' OR (om.payment_status='paid' AND om.fulfillment='delivered')))) AND NOT EXISTS(SELECT 1 FROM return_requests rr WHERE rr.order_id=o.id AND rr.status!='rejected') THEN 1 ELSE 0 END),0) AS sales,
      COALESCE(SUM(CASE WHEN o.status='confirmed' AND COALESCE((SELECT delivered_at FROM order_meta WHERE order_id=o.id),o.updated_at)>=p.since AND (NOT EXISTS(SELECT 1 FROM order_meta om WHERE om.order_id=o.id) OR EXISTS(SELECT 1 FROM order_meta om WHERE om.order_id=o.id AND (om.channel='legacy' OR (om.payment_status='paid' AND om.fulfillment='delivered')))) AND NOT EXISTS(SELECT 1 FROM return_requests rr WHERE rr.order_id=o.id AND rr.status!='rejected') THEN o.total_cents ELSE 0 END),0) AS sold_cents,
      COALESCE(SUM(CASE WHEN o.status='confirmed' AND COALESCE((SELECT delivered_at FROM order_meta WHERE order_id=o.id),o.updated_at)>=p.since AND (NOT EXISTS(SELECT 1 FROM order_meta om WHERE om.order_id=o.id) OR EXISTS(SELECT 1 FROM order_meta om WHERE om.order_id=o.id AND (om.channel='legacy' OR (om.payment_status='paid' AND om.fulfillment='delivered')))) AND NOT EXISTS(SELECT 1 FROM return_requests rr WHERE rr.order_id=o.id AND rr.status!='rejected') THEN (SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id=o.id) ELSE 0 END),0) AS units
    FROM sellers s CROSS JOIN periods p LEFT JOIN orders o ON (o.user_id=s.id OR EXISTS(SELECT 1 FROM order_meta om JOIN members rm ON rm.id=om.reseller_member_id WHERE om.order_id=o.id AND COALESCE(rm.user_id,rm.id)=s.id)) GROUP BY s.id,s.name,p.period,p.since ORDER BY s.name`,
    start.week,
    start.month,
  );
  const qualified = await qualifiedSalesByUser();
  const rules = await getRules();
  const result = new Map<string, ResellerPerformance>();
  for (const r of all) {
    if (!result.has(r.id))
      result.set(r.id, {
        id: r.id,
        name: r.name,
        qualifiedSales: qualified.get(r.id) ?? 0,
        ...resellerLevel(qualified.get(r.id) ?? 0, rules),
        all: {} as PerformanceTotals,
        week: {} as PerformanceTotals,
        month: {} as PerformanceTotals,
      });
    result.get(r.id)![r.period as "all" | "week" | "month"] = {
      requests: r.requests,
      sales: r.sales,
      soldCents: r.soldCents,
      units: r.units,
    };
  }
  return [...result.values()];
}
