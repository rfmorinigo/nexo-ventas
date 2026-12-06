import type { Product, Actor } from "../../shared/contracts";
import { insertProductStatement } from "./repository";
import { database, now, rows } from "../../infrastructure/database";
import { owner } from "../identity/service";
import { activityStatement } from "../activity/repository";
import { assert } from "../../shared/errors";
const samples = [
  [
    "NB-001",
    "Lenovo ThinkPad T14",
    "Notebooks",
    "Lenovo",
    "Intel Core i5 10ª · 16 GB RAM · SSD 256 GB",
    "Reacondicionado",
    "A · Estante 01",
    485000,
    4,
    1,
    "available",
  ],
  [
    "NB-002",
    "Dell Latitude 5420",
    "Notebooks",
    "Dell",
    "Intel Core i5 11ª · 16 GB RAM · SSD 512 GB",
    "Reacondicionado",
    "A · Estante 02",
    620000,
    3,
    1,
    "available",
  ],
  [
    "NB-003",
    "HP EliteBook 840 G5",
    "Notebooks",
    "HP",
    "Intel Core i5 8ª · 8 GB RAM · SSD 256 GB",
    "Usado",
    "A · Estante 03",
    365000,
    1,
    1,
    "available",
  ],
  [
    "PC-001",
    "Dell OptiPlex 7080",
    "PCs de escritorio",
    "Dell",
    "Intel Core i7 10ª · 16 GB RAM · SSD 512 GB",
    "Reacondicionado",
    "B · Estante 01",
    540000,
    2,
    1,
    "available",
  ],
  [
    "MN-001",
    "Samsung Essential 24”",
    "Monitores",
    "Samsung",
    "24 pulgadas · Full HD · HDMI · 75 Hz",
    "Nuevo",
    "C · Estante 01",
    185000,
    6,
    2,
    "available",
  ],
  [
    "MN-002",
    "Dell UltraSharp U2419H",
    "Monitores",
    "Dell",
    "24 pulgadas · IPS · Full HD · DisplayPort",
    "Usado",
    "C · Estante 02",
    210000,
    2,
    1,
    "available",
  ],
  [
    "CP-001",
    "Kingston SSD A400 480 GB",
    "Componentes",
    "Kingston",
    "SATA III · 2.5 pulgadas · Hasta 500 MB/s",
    "Nuevo",
    "D · Cajón 01",
    48500,
    8,
    3,
    "available",
  ],
  [
    "CP-002",
    "Memoria Kingston 8 GB DDR4",
    "Componentes",
    "Kingston",
    "SODIMM · 2666 MHz · Para notebook",
    "Nuevo",
    "D · Cajón 02",
    28500,
    2,
    3,
    "available",
  ],
  [
    "CG-001",
    "Cargador Lenovo USB-C 65 W",
    "Cargadores",
    "Lenovo",
    "Original · USB-C · 20 V / 3.25 A",
    "Usado",
    "D · Cajón 03",
    32500,
    5,
    2,
    "available",
  ],
  [
    "NB-004",
    "Lenovo IdeaPad 3",
    "Notebooks",
    "Lenovo",
    "AMD Ryzen 5 · 8 GB RAM · SSD 256 GB",
    "Usado",
    "Taller · Mesa 02",
    420000,
    1,
    1,
    "service",
  ],
  [
    "CG-002",
    "Cargador HP 65 W",
    "Cargadores",
    "HP",
    "Original · Punta azul · 19.5 V / 3.33 A",
    "Usado",
    "D · Cajón 04",
    29000,
    0,
    2,
    "available",
  ],
  [
    "PC-002",
    "HP ProDesk 400 G4",
    "PCs de escritorio",
    "HP",
    "Intel Core i5 7ª · 8 GB RAM · SSD 240 GB",
    "Reacondicionado",
    "B · Estante 02",
    295000,
    3,
    1,
    "available",
  ],
] as const;
export function demoProducts(): Product[] {
  const at = "2026-11-13T12:00:00Z";
  return samples.map((s, i) => ({
    id: `demo-${i + 1}`,
    sku: s[0],
    name: s[1],
    category: s[2],
    brand: s[3],
    specs: s[4],
    condition: s[5],
    location: s[6],
    priceCents: s[7] * 100,
    quantity: s[8],
    minStock: s[9],
    status: s[10],
    version: 1,
    isDemo: true,
    createdAt: at,
    updatedAt: at,
  }));
}
export async function seedDemo(actor: Actor) {
  owner(actor);
  const count = (
    await rows<{ count: number }>("SELECT COUNT(*) as count FROM products")
  )[0].count;
  assert(
    count === 0,
    "Los ejemplos solo se pueden cargar con el inventario vacío.",
    409,
  );
  await database().batch([
    ...demoProducts().map((p) => insertProductStatement(p, p.id, now(), true)),
    activityStatement(
      actor,
      "Ejemplos cargados",
      "demo",
      "12 referencias ficticias para probar el sistema",
    ),
  ]);
}
export async function clearDemo(actor: Actor) {
  owner(actor);
  assert(
    !(
      await rows<{ count: number }>(
        "SELECT COUNT(*) as count FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE p.is_demo=true",
      )
    )[0].count,
    "Hay solicitudes vinculadas a los ejemplos. Archivá esos productos para conservar el historial.",
    409,
  );
  await database().batch([
    database().prepare("DELETE FROM products WHERE is_demo=true"),
    activityStatement(
      actor,
      "Ejemplos eliminados",
      "demo",
      "Inventario de prueba eliminado",
    ),
  ]);
}
