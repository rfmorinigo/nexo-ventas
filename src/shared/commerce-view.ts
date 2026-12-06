import type { BusinessRules } from "../modules/commerce/rules";
export interface Sale {
  assignedUnits?: { tag: string; serial: string | null }[];
  orderId: string;
  version: number;
  number: number;
  customer: string;
  contact: string;
  email: string;
  totalCents: number;
  status: string;
  createdAt: string;
  channel: string;
  deliveryAddress: string;
  fulfillment: string;
  paymentLink: string;
  paymentMethod: string;
  paymentStatus: string;
  purchaseCode: string;
  resellerName: string;
  verified: boolean;
  commissionCents: number;
  commissionState: string;
}
export interface ReturnCase {
  id: string;
  customer: string;
  number: number;
  ownerNote: string;
  reason: string;
  status: string;
}
export interface Application {
  id: string;
  name: string;
  username: string;
  status: string;
  contact: string;
  experience: string;
}
export interface CommerceData {
  orders: Sale[];
  gains: Record<string, number>;
  eligibility: {
    level: string;
    nextLevel: string | null;
    remaining: number;
    required: number;
    sales: number;
    suspended: boolean;
    eligible: boolean;
  } | null;
  rules: BusinessRules;
  profiles: {
    memberId: string;
    wholesaleApproved: boolean;
    suspended: boolean;
  }[];
  applications: Application[];
  returns: ReturnCase[];
}
export type CommerceDialog =
  | { kind: "order"; item: Sale; action: string }
  | { kind: "return"; item: { id: string }; action: string }
  | { kind: "application"; item: { id: string }; action: string }
  | { kind: "wholesale"; item: Record<string, never>; action?: undefined };
export interface Tracking {
  number: number;
  totalCents: number;
  status: string;
  paymentStatus: string;
  fulfillment: string;
  canPay: boolean;
  canReturn: boolean;
  items: { productId: string; name: string; quantity: number }[];
  returnRequest: { status: string; owner_note: string } | null;
}
