import { database, now } from "../../infrastructure/database";
import { credentialStatement } from "../identity/auth";
import { blankEquipment } from "../../shared/hardware";
import { createProduct } from "./service";
import { createOrder } from "../orders/service";
import { orderAction } from "../commerce/service";
import type { Actor, ProductInput } from "../../shared/contracts";
import type { UnitDraft } from "../../shared/units";
export async function seedWorkshop(users: Record<string, string>) {
  if (process.env.NEXO_DEMO !== "1" || process.env.DATABASE_URL)
    throw Error("Los ejemplos requieren el entorno de demostración local.");
  const admin: Actor = {
    memberId: "demo-admin",
    userId: "demo-admin",
    name: "Administrador de muestra",
    email: "admin.demo",
    role: "admin",
  };
  const seller: Actor = {
    memberId: "demo-seller",
    userId: "demo-seller",
    email: "revendedor.demo",
    name: "Luz · Demo",
    role: "reseller",
  };
  if (
    !(await database()
      .prepare("SELECT id FROM members WHERE id=?")
      .bind(admin.memberId)
      .first())
  ) {
    await database().batch([
      database()
        .prepare("INSERT INTO members VALUES(?,?,?,?,'admin',NULL,?)")
        .bind(admin.memberId, admin.userId, admin.email, admin.name, now()),
      database().prepare(
        "UPDATE members SET email='dueno.demo',name='Enzo · Demo' WHERE id='nexo-owner-enzo'",
      ),
      database()
        .prepare("INSERT INTO members VALUES(?,?,?,?,'reseller',NULL,?)")
        .bind(seller.memberId, seller.userId, seller.email, seller.name, now()),
      database()
        .prepare(
          "INSERT INTO members VALUES('test-reseller','nexo-test-reseller','prueba@example.invalid','Revendedor de prueba','reseller',NULL,?)",
        )
        .bind(now()),
      await credentialStatement(admin.memberId, users["admin.demo"], false),
      await credentialStatement("nexo-owner-enzo", users["dueno.demo"], false),
      await credentialStatement(
        seller.memberId,
        users["revendedor.demo"],
        false,
      ),
    ]);
  }
  const product: ProductInput = {
    sku: "MUESTRA-T14",
    name: "Lenovo ThinkPad T14",
    category: "Notebooks",
    brand: "Lenovo",
    condition: "Reacondicionado",
    tracking: "serial",
    specs: "",
    location: "Estante A",
    quantity: 0,
    minStock: 1,
    stockAlertEnabled: true,
    priceCents: 48000000,
    status: "available",
    equipment: {
      ...blankEquipment(),
      model: "T14 Gen 2",
      cpuBrand: "Intel",
      cpuModel: "Core i5-1145G7",
      ramType: "DDR4",
      ramGb: 16,
      disks: [{ type: "SSD NVMe", capacity: 512, unit: "GB" }],
      graphicsType: "Integrada",
      graphicsModel: "Iris Xe",
      operatingSystem: "Windows 11 Pro",
      accessories: "Cargador USB-C",
    },
  };
  const unit = (n: number): UnitDraft => ({
    assetTag: "DEMO-T14-0" + n,
    serial: "MUESTRA-SN-0" + n,
    location: "Estante A",
    condition: "Reacondicionado",
    technicalNotes: "Batería comprobada",
    costCents: 31000000,
    state: n === 3 ? "service" : "available",
  });
  const get = async (sku: string) =>
    (
      await database()
        .prepare("SELECT id FROM products WHERE sku=?")
        .bind(sku)
        .first<{ id: string }>()
    )?.id;
  const pc =
    (await get(product.sku)) ||
    (await createProduct(admin, {
      ...product,
      units: [unit(1), unit(2), unit(3)],
    }));
  const desk = {
    ...product,
    sku: "MUESTRA-PC",
    name: "PC de escritorio Ryzen",
    brand: "Armada",
    category: "PCs de escritorio",
    priceCents: 72000000,
    equipment: {
      ...blankEquipment(false),
      cpuBrand: "AMD",
      cpuModel: "Ryzen 5 5600",
      ramType: "DDR4",
      ramGb: 32,
      disks: [
        { type: "SSD NVMe", capacity: 512, unit: "GB" },
        { type: "HDD", capacity: 2, unit: "TB" },
      ],
      graphicsType: "Dedicada",
      graphicsModel: "Radeon RX 6600",
      motherboard: "B550",
      powerSupply: "550 W",
    },
  };
  if (!(await get(desk.sku)))
    await createProduct(admin, {
      ...desk,
      units: [
        {
          ...unit(1),
          assetTag: "DEMO-PC-01",
          serial: null,
          costCents: 49000000,
        },
      ],
    });
  const input = {
    items: [{ productId: pc, quantity: 1 }],
    customer: "Cliente de ejemplo",
    contact: "cliente@example.test",
    email: "cliente@example.test",
    notes: "",
    idempotencyKey: "fixture-sale",
  };
  // Reopening the demo preserves all the operator's edits.
  const existing = await database()
    .prepare("SELECT id FROM orders WHERE user_id=? AND idempotency_key=?")
    .bind(seller.userId, input.idempotencyKey)
    .first();
  if (!existing) {
    const sale = await createOrder(seller, input);
    for (const [index, action] of [
      "confirm",
      "paid",
      "deliver",
      "verify",
    ].entries())
      await orderAction(admin, sale, { action, version: index + 1 });
    await createOrder(seller, {
      ...input,
      customer: "Consulta de muestra",
      idempotencyKey: "fixture-pending",
    });
  }
}
