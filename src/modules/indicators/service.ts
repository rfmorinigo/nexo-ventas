import { rows } from "../../infrastructure/database";
import type { Actor } from "../../shared/contracts";
import type {
  Dashboard,
  OperationTotals,
  Period,
} from "../../shared/indicators";
import { periodStarts } from "../orders/periods";
import { owner } from "../identity/service";
export async function dashboard(actor: Actor): Promise<Dashboard> {
  owner(actor);
  const start = periodStarts();
  const [stock, flow, periods] = await Promise.all([
    rows<Omit<Dashboard, "periods">>(`WITH items AS (
   SELECT quantity AS n,price_cents,cost_cents,status AS state FROM products WHERE tracking='bulk' AND status!='archived'
   UNION ALL SELECT 1,p.price_cents,u.cost_cents,CASE WHEN u.state='available' AND p.status='service' THEN 'service' ELSE u.state END
     FROM inventory_units u JOIN products p ON p.id=u.product_id WHERE p.status!='archived'
  ) SELECT (SELECT count(*) FROM products WHERE status!='archived') AS references,
   COALESCE(sum(n) FILTER(WHERE state='available'),0) AS available, COALESCE(sum(n) FILTER(WHERE state='service'),0) AS workshop,
   (SELECT COALESCE(sum(oi.quantity),0) FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN order_meta m ON m.order_id=o.id WHERE o.status='confirmed' AND m.fulfillment='pending') AS allocated,
   (SELECT count(*) FROM products WHERE stock_alert_enabled AND status='available' AND quantity<=min_stock) AS low_stock,
   COALESCE(sum(n*price_cents) FILTER(WHERE state IN ('available','service')),0) AS stock_value_cents,
   COALESCE(sum(n*cost_cents) FILTER(WHERE state IN ('available','service')),0) AS purchase_cost_cents,
   COALESCE(sum(n) FILTER(WHERE state IN ('available','service') AND cost_cents IS NULL),0) AS uncosted FROM items`),
    rows<{
      pending: number;
      returns: number;
      applications: number;
      resellers: number;
    }>(`SELECT
   (SELECT count(*) FROM orders o JOIN order_meta m ON m.order_id=o.id WHERE o.status='pending' AND m.fulfillment!='cancelled' AND o.user_id!='nexo-test-reseller') AS pending,
   (SELECT count(*) FROM return_requests WHERE status IN ('pending','approved','received')) AS returns,
   (SELECT count(*) FROM applications WHERE status='pending') AS applications,
   (SELECT count(*) FROM members m LEFT JOIN reseller_profiles p ON p.member_id=m.id WHERE m.role='reseller' AND m.id!='test-reseller' AND NOT COALESCE(p.suspended,false)) AS resellers`),
    rows<OperationTotals & { period: Period }>(
      `WITH periods(period,since) AS (VALUES ('all',''),('week',?::text),('month',?::text)),
   line_cost AS (
    SELECT oi.order_id,oi.quantity,oi.price_cents,
      CASE WHEN p.tracking='bulk' THEN CASE WHEN oi.cost_cents IS NULL THEN 0 ELSE oi.quantity END ELSE c.known END AS known,
      CASE WHEN p.tracking='bulk' THEN oi.quantity*COALESCE(oi.cost_cents,0) ELSE c.cost END AS cost
    FROM order_items oi JOIN products p ON p.id=oi.product_id LEFT JOIN LATERAL
      (SELECT count(ua.cost_cents) AS known, COALESCE(sum(ua.cost_cents),0) AS cost FROM unit_assignments ua WHERE ua.order_id=oi.order_id AND ua.product_id=oi.product_id) c ON true
   ), sales AS (
    SELECT o.id,o.total_cents,m.delivered_at,sum(l.quantity) AS units,sum(l.known*l.price_cents) AS known_revenue,
      sum(l.cost) AS cost,sum(l.quantity-l.known) AS unknown_units
    FROM orders o JOIN order_meta m ON m.order_id=o.id JOIN line_cost l ON l.order_id=o.id
    WHERE o.status='confirmed' AND o.user_id!='nexo-test-reseller' AND m.fulfillment='delivered' AND m.payment_status='paid'
      AND NOT EXISTS(SELECT 1 FROM return_requests rr WHERE rr.order_id=o.id AND rr.status!='rejected')
    GROUP BY o.id,o.total_cents,m.delivered_at
   ) SELECT period,(SELECT count(*) FROM orders o WHERE o.created_at>=p.since AND o.user_id!='nexo-test-reseller') AS requests,
    count(s.id) AS sale_count, COALESCE(sum(s.total_cents),0) AS revenue_cents, COALESCE(sum(s.units),0) AS sold_units,
    COALESCE(sum(s.known_revenue),0) AS known_revenue_cents, COALESCE(sum(s.cost),0) AS known_cost_cents, COALESCE(sum(s.unknown_units),0) AS unknown_cost_units
    FROM periods p LEFT JOIN sales s ON s.delivered_at>=p.since GROUP BY p.period,p.since`,
      start.week,
      start.month,
    ),
  ]);
  const selectPeriod = (value: Period) => {
    const row = periods.find((p) => p.period === value);
    if (!row) throw Error("Falta el período " + value);
    return row;
  };
  return {
    ...stock[0],
    ...flow[0],
    periods: {
      week: selectPeriod("week"),
      month: selectPeriod("month"),
      all: selectPeriod("all"),
    },
  };
}
