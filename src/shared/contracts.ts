export const CATEGORIES = [
  "Notebooks",
  "PCs de escritorio",
  "Monitores",
  "Componentes",
  "Cargadores",
] as const;
export const CONDITIONS = ["Nuevo", "Reacondicionado", "Usado"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Role = "admin" | "owner" | "reseller";
export type ProductStatus = "available" | "service" | "archived";
import type { Equipment } from "./hardware";
import type { InventoryUnit } from "./units";
import type { Dashboard } from "./indicators";
export type { Equipment } from "./hardware";
export interface Product {
  equipment?: Equipment;
  tracking?: "bulk" | "serial";
  units?: InventoryUnit[];
  costCents?: number | null;
  stockAlertEnabled?: boolean;
  id: string;
  sku: string;
  name: string;
  category: Category;
  brand: string;
  specs: string;
  condition: (typeof CONDITIONS)[number];
  location: string;
  priceCents: number;
  quantity: number;
  minStock: number;
  status: ProductStatus;
  version: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}
export type ProductInput = Omit<
  Product,
  "id" | "version" | "isDemo" | "createdAt" | "updatedAt" | "units"
>;
export interface Member {
  hasPassword?: boolean;
  suspended?: boolean;
  wholesaleApproved?: boolean;
  id: string;
  userId: string | null;
  email: string;
  name: string;
  role: Role;
  ownerSlot: number | null;
  createdAt: string;
}
export interface Actor {
  userId: string;
  email: string;
  name: string;
  role: Role;
  memberId: string;
  mustChangePassword?: boolean;
}
export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  priceCents: number;
}
export interface Order {
  id: string;
  number: number;
  userId: string;
  customer: string;
  contact: string;
  notes: string;
  status: "pending" | "confirmed" | "cancelled";
  totalCents: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}
export interface Activity {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityId: string;
  detail: string;
  createdAt: string;
}
export interface Snapshot {
  actor: Actor | null;
  products: Product[];
  orders: Order[];
  members: Member[];
  activity: Activity[];
  demo: boolean;
  canSwitchRole?: boolean;
  resellerStats?: ResellerPerformance[];
  indicators?: Dashboard;
}
export interface CartLine {
  productId: string;
  quantity: number;
}

export interface PerformanceTotals {
  requests: number;
  sales: number;
  soldCents: number;
  units: number;
}
export interface ResellerPerformance {
  qualifiedSales: number;
  level: string;
  nextLevel: string | null;
  nextAt: number | null;
  id: string;
  name: string;
  all: PerformanceTotals;
  week: PerformanceTotals;
  month: PerformanceTotals;
}
export interface SaleNotification {
  id: string;
  orderId: string;
  title: string;
  detail: string;
  createdAt: string;
  read: boolean;
  target?: string;
}
