import { assert } from "../../shared/errors";
export interface BusinessRules {
  bronzeSales: number;
  silverSales: number;
  goldSales: number;
  commissionBps: number;
  wholesaleDiscountBps: number;
  qualifyingSales: number;
  holdDays: number;
  wholesaleEnabled: boolean;
  version: number;
}
export const amountAtRate = (cents: number, bps: number) =>
  Math.round((cents * bps) / 10000);
export function parseRules(v: Record<string, unknown>): BusinessRules {
  for (const [key, min, max] of [
    ["commissionBps", 0, 9000],
    ["wholesaleDiscountBps", 0, 9000],
    ["qualifyingSales", 1, 1000],
    ["holdDays", 0, 180],
    ["version", 1, 1000000],
  ] as const)
    assert(
      Number.isSafeInteger(v[key]) &&
        Number(v[key]) >= min &&
        Number(v[key]) <= max,
      `Regla ${key}: valor inválido.`,
    );
  assert(
    typeof v.wholesaleEnabled === "boolean",
    "Indicá si habilitás el precio comercial.",
  );
  const thresholds = {
    bronzeSales: v.bronzeSales ?? 5,
    silverSales: v.silverSales ?? 15,
    goldSales: v.goldSales ?? 30,
  };
  assert(
    Object.values(thresholds).every(
      (n) => Number.isSafeInteger(n) && Number(n) >= 1 && Number(n) <= 1000000,
    ),
    "Los umbrales de nivel deben ser enteros positivos.",
  );
  assert(
    Number(thresholds.bronzeSales) < Number(thresholds.silverSales) &&
      Number(thresholds.silverSales) < Number(thresholds.goldSales),
    "Los niveles deben crecer: Bronce < Plata < Oro.",
  );
  return { ...v, ...thresholds } as unknown as BusinessRules;
}
export function commissionState(
  meta: {
    channel: string;
    paymentStatus: string;
    fulfillment: string;
    eligibleAt: string | null;
    verified: boolean;
    commissionPaidAt: string | null;
  },
  returned: string | undefined,
  at = new Date().toISOString(),
) {
  if (meta.channel === "wholesale") return "pending";
  if (
    meta.fulfillment === "cancelled" ||
    ["refunded", "charged_back"].includes(meta.paymentStatus) ||
    ["approved", "received", "refunded"].includes(returned ?? "")
  )
    return meta.commissionPaidAt ? "recoverable" : "void";
  if (returned === "pending")
    return meta.commissionPaidAt ? "review" : "blocked";
  if (meta.commissionPaidAt) return "paid";
  if (!meta.eligibleAt) return "pending";
  return meta.paymentStatus === "paid" &&
    meta.fulfillment === "delivered" &&
    meta.verified &&
    meta.eligibleAt <= at
    ? "available"
    : "pending";
}
export const text = (
  v: unknown,
  max: number,
  label: string,
  required = true,
) => {
  assert(typeof v === "string", `${label}: dato inválido.`);
  const s = v.trim();
  assert(
    s.length <= max && (!required || s.length > 0),
    `Completá ${label} (máximo ${max} caracteres).`,
  );
  return s;
};
