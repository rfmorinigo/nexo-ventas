export interface OperationTotals {
  requests: number;
  saleCount: number;
  revenueCents: number;
  soldUnits: number;
  knownRevenueCents: number;
  knownCostCents: number;
  unknownCostUnits: number;
}
export type Period = "week" | "month" | "all";
export interface Dashboard {
  periods: Record<Period, OperationTotals>;
  references: number;
  available: number;
  workshop: number;
  allocated: number;
  lowStock: number;
  stockValueCents: number;
  purchaseCostCents: number;
  uncosted: number;
  pending: number;
  returns: number;
  applications: number;
  resellers: number;
}
