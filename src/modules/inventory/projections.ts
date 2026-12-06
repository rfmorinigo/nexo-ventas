import type { Product } from "../../shared/contracts";
import { publicSpecs } from "../../shared/hardware";
export function resellerProduct(p: Product): Product {
  const {
    id,
    sku,
    name,
    brand,
    category,
    priceCents,
    quantity,
    condition,
    status,
    version,
    isDemo,
    createdAt,
    updatedAt,
  } = p;
  const equipment = p.equipment
    ? { ...p.equipment, observations: "" }
    : undefined;
  return {
    id,
    sku,
    name,
    brand,
    category,
    priceCents,
    quantity,
    condition,
    status,
    version,
    isDemo,
    createdAt,
    updatedAt,
    equipment,
    specs: equipment ? publicSpecs(equipment) : p.specs,
    location: "",
    minStock: 0,
    stockAlertEnabled: false,
  };
}
