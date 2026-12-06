import assert from "node:assert/strict";
import { testRuntime } from "../tests/api-runtime.ts";
const mf = await testRuntime("integration-only-setup-token-123456789");
let checks = 0;
try {
  const db = mf.db;
  const admin = {
    "oai-authenticated-user-id": "integration-admin",
    "oai-authenticated-user-email": "admin@example.invalid",
  };
  const api = async (path, method = "GET", body, headers = admin) => {
    const res = await mf.dispatchFetch("https://nexo.test/api/" + path, {
      method,
      headers: {
        ...headers,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return {
      status: res.status,
      body: await res.json(),
      cookie: res.headers.get("set-cookie")?.split(";")[0],
    };
  };
  const expect = (actual, expected, label) => {
    assert.equal(actual, expected, label);
    checks++;
    console.log("✓ " + label);
  };
  expect(
    (
      await api("snapshot", "GET", undefined, {
        "oai-authenticated-user-id": "early-stranger",
        "oai-authenticated-user-email": "stranger@example.invalid",
      })
    ).status,
    401,
    "external identity headers cannot create a Nexo session",
  );
  let setup = await api(
    "auth/setup",
    "POST",
    {
      token: "integration-only-setup-token-123456789",
      username: "admin",
      password: "AdminTestPass123!",
    },
    {},
  );
  expect(setup.status, 200, "admin setup with one-time secret");
  Object.assign(admin, { cookie: setup.cookie });
  expect(
    (
      await api(
        "auth/setup",
        "POST",
        {
          token: "integration-only-setup-token-123456789",
          username: "attacker",
          password: "OtherPassword123!",
        },
        {},
      )
    ).status,
    409,
    "setup cannot replace configured administrator",
  );
  let r = await api("snapshot");
  expect(r.status, 200, "administrator bootstrap");
  expect(
    r.body.members.length,
    1,
    "only Enzo visible, admin and test account hidden",
  );
  expect(r.body.actor.role, "admin", "first private user is administrator");
  expect((await api("demo", "POST", {})).status, 200, "load seed dataset");
  r = await api("snapshot");
  expect(r.body.products.length, 12, "persistent seed data");
  const product = r.body.products.find((p) => p.sku === "NB-001");
  const testReseller = { ...admin, "x-nexo-view": "reseller" };
  r = await api("snapshot", "GET", undefined, testReseller);
  expect(
    r.body.actor.role,
    "reseller",
    "test session is a real reseller actor",
  );
  expect(r.body.members.length, 0, "reseller cannot read team");
  expect(r.body.activity.length, 0, "reseller cannot read private activity");
  expect(
    r.body.products[0].location,
    "",
    "reseller cannot read warehouse locations",
  );
  expect(
    (await api("products", "POST", product, testReseller)).status,
    403,
    "reseller cannot create products",
  );
  expect(
    (await api("products/" + product.id, "PUT", product, testReseller)).status,
    403,
    "reseller cannot edit stock",
  );
  const order = {
    customer: "Cliente de prueba",
    contact: "contacto@example.invalid",
    notes: "Integration test",
    idempotencyKey: "request-1",
    items: [{ productId: product.id, quantity: 2, priceCents: 1 }],
  };
  r = await api("orders", "POST", order, testReseller);
  expect(r.status, 201, "reseller creates request");
  const key = r.body.id;
  r = await api("snapshot");
  expect(
    r.body.products.find((p) => p.id === product.id).quantity,
    4,
    "pending request does not deduct stock",
  );
  expect(
    r.body.orders[0].totalCents,
    product.priceCents * 2,
    "price calculated by server",
  );
  expect(
    (await api("orders/" + key, "PATCH", { status: "confirmed" }, testReseller))
      .status,
    403,
    "reseller cannot confirm a sale",
  );
  expect(
    (await api("orders/" + key, "PATCH", { status: "confirmed" })).status,
    200,
    "administrator confirms a sale",
  );
  r = await api("snapshot");
  expect(
    r.body.products.find((p) => p.id === product.id).quantity,
    2,
    "confirmation deducts stock",
  );
  expect(
    (await api("orders/" + key, "PATCH", { status: "confirmed" })).status,
    409,
    "repeated confirmation rejected",
  );
  expect(
    (await api("products/" + product.id, "PUT", product)).status,
    409,
    "stale product update rejected",
  );
  const retry = await api("orders", "POST", order, testReseller);
  expect(retry.body.id, key, "idempotency prevents duplicate requests");
  const over = {
    ...order,
    idempotencyKey: "request-2",
    items: [{ productId: product.id, quantity: 2 }],
  };
  const a = await api("orders", "POST", over, testReseller),
    b = await api(
      "orders",
      "POST",
      { ...over, idempotencyKey: "request-3" },
      testReseller,
    );
  expect(
    (await api("orders/" + a.body.id, "PATCH", { status: "confirmed" })).status,
    200,
    "first remaining-stock sale succeeds",
  );
  expect(
    (await api("orders/" + b.body.id, "PATCH", { status: "confirmed" })).status,
    409,
    "overselling prevented by database trigger",
  );
  expect(
    (
      await api("snapshot", "GET", undefined, {
        "oai-authenticated-user-id": "stranger",
        "oai-authenticated-user-email": "stranger@example.invalid",
      })
    ).status,
    401,
    "unknown account rejected",
  );
  expect(
    (
      await api("members", "POST", {
        name: "Segundo dueño",
        email: "second@example.invalid",
        role: "owner",
        password: "OwnerTestPass123!",
      })
    ).status,
    201,
    "second owner can be added",
  );
  expect(
    (
      await api("members", "POST", {
        name: "Tercer dueño",
        email: "third@example.invalid",
        role: "owner",
        password: "OwnerTestPass123!",
      })
    ).status,
    409,
    "third owner rejected",
  );
  const equipment = {
    model: "T14",
    type: "Notebook",
    cpuBrand: "Intel",
    cpuModel: "Core i5-10210U",
    cpuGeneration: "10",
    cpuSpeed: "1.60",
    ramType: "DDR4",
    ramGb: "16",
    diskType: "SSD",
    diskCapacity: "1",
    diskUnit: "TB",
    observations: "Batería probada",
  };
  r = await api("products", "POST", {
    ...product,
    sku: "ROUNDTRIP-CPU",
    equipment,
    stockAlertEnabled: true,
  });
  expect(r.status, 201, "create structured computer");
  const computerId = r.body.id;
  r = await api("snapshot");
  const savedComputer = r.body.products.find((p) => p.id === computerId);
  assert.deepEqual(savedComputer.equipment.disks, [
    { type: "SSD", capacity: 1, unit: "TB" },
  ]);
  checks++;
  expect(savedComputer.stockAlertEnabled, true, "stock alert opt in persists");
  expect(
    (
      await api("products/" + computerId, "PUT", {
        ...savedComputer,
        stockAlertEnabled: false,
        equipment: { ...equipment, ramGb: "32" },
      })
    ).status,
    200,
    "edit structured computer",
  );
  r = await api("snapshot");
  const editedComputer = r.body.products.find((p) => p.id === computerId);
  expect(editedComputer.equipment.ramGb, 32, "hardware edits persist");
  expect(
    editedComputer.stockAlertEnabled,
    false,
    "stock alert can be disabled",
  );
  expect(
    (
      await api("products", "POST", {
        ...product,
        sku: "INVALID-CPU",
        equipment: { ...equipment, ramGb: "-4" },
      })
    ).status,
    400,
    "server rejects invalid hardware capacity",
  );

  expect(
    (await api("orders", "POST", order)).status,
    403,
    "administrator has no purchase flow",
  );
  expect(
    (await api("products", "POST", { ...product, sku: "" })).status,
    201,
    "SKU may be omitted and is generated",
  );
  let ownerLogin = await api(
    "auth/login",
    "POST",
    { username: "second@example.invalid", password: "OwnerTestPass123!" },
    {},
  );
  const ownerCookie = { cookie: ownerLogin.cookie };
  expect(ownerLogin.status, 200, "owner logs in with Nexo password");
  expect(
    (
      await api(
        "members",
        "POST",
        {
          name: "Seller",
          email: "seller",
          role: "reseller",
          password: "SellerTempPass123!",
        },
        ownerCookie,
      )
    ).status,
    403,
    "temporary password must be changed before mutations",
  );
  let changed = await api(
    "auth/password",
    "POST",
    { currentPassword: "OwnerTestPass123!", password: "OwnerNewPass123!" },
    ownerCookie,
  );
  expect(changed.status, 200, "owner changes temporary password");
  expect(
    (await api("snapshot", "GET", undefined, ownerCookie)).status,
    401,
    "password change revokes previous session",
  );
  ownerCookie.cookie = changed.cookie;
  expect(
    (
      await api(
        "members",
        "POST",
        {
          name: "ExtraOwner",
          email: "extraowner",
          role: "owner",
          password: "ExtraOwnerPass123!",
        },
        ownerCookie,
      )
    ).status,
    403,
    "owner cannot grant owner privileges",
  );
  expect(
    (
      await api(
        "members",
        "POST",
        {
          name: "Seller",
          email: "seller",
          role: "reseller",
          password: "SellerTempPass123!",
        },
        ownerCookie,
      )
    ).status,
    201,
    "owner can create a reseller account",
  );
  const sellerLogin = await api(
    "auth/login",
    "POST",
    { username: "seller", password: "SellerTempPass123!" },
    {},
  );
  expect(sellerLogin.status, 200, "reseller logs in with Nexo credentials");
  changed = await api(
    "auth/password",
    "POST",
    { currentPassword: "SellerTempPass123!", password: "SellerNewPass123!" },
    { cookie: sellerLogin.cookie },
  );
  expect(changed.status, 200, "reseller chooses permanent password");
  const sellerCookie = { cookie: changed.cookie };
  expect(
    (await api("products", "POST", product, sellerCookie)).status,
    403,
    "real reseller cannot modify stock",
  );
  expect(
    (await api("members", "POST", {}, sellerCookie)).status,
    403,
    "reseller cannot manage accounts",
  );
  expect(
    (await api("notifications", "GET", undefined, sellerCookie)).body.items
      .length,
    0,
    "reseller cannot read owner notifications",
  );
  expect(
    (
      await api(
        "orders",
        "POST",
        { ...order, idempotencyKey: "owner-order" },
        ownerCookie,
      )
    ).status,
    403,
    "owner cannot purchase own products",
  );
  const sellerOrder = {
    ...order,
    idempotencyKey: "real-seller-request",
    items: [{ productId: computerId, quantity: 1 }],
  };
  const sale = await api("orders", "POST", sellerOrder, sellerCookie);
  expect(sale.status, 201, "real reseller creates request");
  const notices = await api("notifications", "GET", undefined, ownerCookie);
  const notice = notices.body.items.find((n) => n.orderId === sale.body.id);
  expect(
    !!notice,
    true,
    "request and owner notification are persisted together",
  );
  await api("orders", "POST", sellerOrder, sellerCookie);
  expect(
    (
      await api("notifications", "GET", undefined, ownerCookie)
    ).body.items.filter((n) => n.orderId === sale.body.id).length,
    1,
    "request retry does not duplicate notifications",
  );
  expect(
    (await api("notifications/" + notice.id, "PATCH", {}, ownerCookie)).status,
    200,
    "owner marks notification read",
  );
  expect(
    (await api("notifications", "GET", undefined, ownerCookie)).body.items.find(
      (n) => n.id === notice.id,
    ).read,
    true,
    "notification read persists",
  );
  expect(
    (await api("notifications", "GET")).body.items.find(
      (n) => n.id === notice.id,
    ).read,
    false,
    "read state is separate per recipient",
  );
  expect(
    (
      await api(
        "orders/" + sale.body.id,
        "PATCH",
        { status: "confirmed" },
        ownerCookie,
      )
    ).status,
    200,
    "owner confirms reseller sale",
  );
  let ownCommerce = await api("commerce", "GET", undefined, ownerCookie);
  let managed = ownCommerce.body.orders.find((o) => o.orderId === sale.body.id);
  await api(
    "commerce/orders/" + sale.body.id,
    "PATCH",
    { action: "paid", version: managed.version },
    ownerCookie,
  );
  managed = (
    await api("commerce", "GET", undefined, ownerCookie)
  ).body.orders.find((o) => o.orderId === sale.body.id);
  await api(
    "commerce/orders/" + sale.body.id,
    "PATCH",
    { action: "deliver", version: managed.version },
    ownerCookie,
  );
  r = await api("snapshot");
  const seller = r.body.members.find((m) => m.email === "seller");
  const metric = r.body.resellerStats.find((s) => s.id === seller.userId);
  expect(metric.all.requests, 1, "performance counts all real seller requests");
  expect(metric.month.sales, 1, "monthly performance counts confirmed sales");
  expect(
    metric.week.soldCents,
    product.priceCents,
    "weekly revenue uses confirmed sale price",
  );
  expect(metric.month.units, 1, "monthly units reflect sale quantities");
  expect(
    r.body.resellerStats.some((s) => s.id === "nexo-test-reseller"),
    false,
    "performance excludes test reseller",
  );
  expect(
    (await api("snapshot", "GET", undefined, ownerCookie)).body.members.some(
      (m) => m.id === seller.id,
    ),
    true,
    "owner sees reseller accounts",
  );
  const edit = {
    name: "Seller updated",
    email: "seller.updated",
    suspended: false,
    wholesaleApproved: true,
  };
  expect(
    (await api("members/" + seller.id, "PUT", edit, ownerCookie)).status,
    200,
    "owner edits reseller data and commercial approval",
  );
  let editedMember = (
    await api("snapshot", "GET", undefined, ownerCookie)
  ).body.members.find((m) => m.id === seller.id);
  expect(
    editedMember.userId,
    seller.userId,
    "editing preserves sales identity",
  );
  expect(
    editedMember.wholesaleApproved,
    true,
    "commercial approval is persisted",
  );
  expect(
    (
      await api(
        "members/" + seller.id,
        "PUT",
        { ...edit, role: "admin" },
        ownerCookie,
      )
    ).status,
    403,
    "owner cannot elevate a reseller role",
  );
  expect(
    (await api("members/nexo-owner-enzo", "PUT", edit, ownerCookie)).status,
    403,
    "reseller edit endpoint protects owners",
  );
  expect(
    (await api("members/" + seller.id, "PUT", edit, sellerCookie)).status,
    403,
    "reseller cannot edit privileged account data",
  );
  expect(
    (
      await api(
        "auth/login",
        "POST",
        { username: "seller.updated", password: "SellerNewPass123!" },
        {},
      )
    ).status,
    200,
    "updated username works with existing password",
  );
  expect(
    (
      await api(
        "members/" + seller.id,
        "PUT",
        { ...edit, email: "seller", suspended: true },
        ownerCookie,
      )
    ).status,
    200,
    "owner suspends reseller operation",
  );
  expect(
    (await api("snapshot", "GET", undefined, sellerCookie)).status,
    401,
    "suspension through team closes current sessions",
  );
  await api(
    "members/" + seller.id,
    "PUT",
    { ...edit, email: "seller", suspended: false },
    ownerCookie,
  );
  expect(
    (
      await api(
        "members/" + seller.id,
        "PATCH",
        { password: "SellerResetPass123!" },
        ownerCookie,
      )
    ).status,
    200,
    "owner resets reseller password",
  );
  expect(
    (await api("snapshot", "GET", undefined, sellerCookie)).status,
    401,
    "password reset invalidates existing sessions",
  );
  expect(
    (
      await api(
        "auth/login",
        "POST",
        { username: "seller", password: "wrong-password" },
        {},
      )
    ).status,
    401,
    "wrong password rejected",
  );
  expect(
    (
      await api(
        "auth/login",
        "POST",
        { username: "seller", password: "SellerResetPass123!" },
        {},
      )
    ).status,
    200,
    "reset password works",
  );
  const adminMember = await db
    .prepare("SELECT id FROM members WHERE role='admin'")
    .first();
  expect(
    (await api("members/" + adminMember.id, "DELETE", {}, ownerCookie)).status,
    403,
    "owner cannot remove administrator",
  );
  expect(
    (await api("members/nexo-owner-enzo", "DELETE", {}, ownerCookie)).status,
    403,
    "owner cannot remove another owner",
  );
  expect(
    (
      await api("snapshot", "GET", undefined, {
        cookie: "nexo_session=" + "f".repeat(64),
      })
    ).status,
    401,
    "forged session token rejected",
  );
  const logout = await api("auth/logout", "POST", {}, ownerCookie);
  expect(logout.status, 200, "logout succeeds");
  expect(
    (await api("snapshot", "GET", undefined, ownerCookie)).status,
    401,
    "logout revokes session server-side",
  );
  for (let i = 0; i < 10; i++)
    await api(
      "auth/login",
      "POST",
      { username: "unknownuser", password: "invalid-password" },
      {},
    );
  expect(
    (
      await api(
        "auth/login",
        "POST",
        { username: "unknownuser", password: "invalid-password" },
        {},
      )
    ).status,
    429,
    "login attempts are limited",
  );
  console.log(`\n${checks} API/PostgreSQL integration checks passed.`);
} finally {
  await mf.dispose();
}
