import type { Product } from "../../shared/contracts";
export type StoreProduct = Pick<
  Product,
  | "id"
  | "name"
  | "brand"
  | "sku"
  | "category"
  | "condition"
  | "quantity"
  | "priceCents"
  | "specs"
>;
export type StoreData = {
  products: StoreProduct[];
  commissionPercent: number;
  onlinePayment: boolean;
};
export interface Receipt {
  code: string;
  totalCents: number;
}
export interface Lookup {
  code: string;
  email: string;
}
