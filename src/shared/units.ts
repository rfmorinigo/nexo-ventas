export const UNIT_LABELS = {
  available: "Disponible",
  service: "En taller",
  allocated: "Asignada",
  sold: "Vendida",
  retired: "De baja",
} as const;
export type UnitState = keyof typeof UNIT_LABELS;
export interface InventoryUnit {
  id: string;
  productId: string;
  assetTag: string;
  serial: string | null;
  location: string;
  condition: string;
  technicalNotes: string;
  costCents: number | null;
  state: UnitState;
}
export type UnitDraft = Omit<InventoryUnit, "productId" | "id"> & {
  id?: string;
};
export interface Movement {
  id: number;
  productId: string;
  unitId: string | null;
  assetTag: string | null;
  orderId: string | null;
  reason: string;
  delta: number;
  createdAt: string;
}
export const MOVEMENT_LABELS: Record<string, string> = {
  ...UNIT_LABELS,
  available: "Ingreso o liberación",
  allocated: "Asignación",
  sold: "Entrega",
  service: "Ingreso a taller",
  adjust: "Ajuste de stock",
};
