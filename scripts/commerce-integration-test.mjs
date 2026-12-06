import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { testRuntime } from "../tests/api-runtime.ts";
let payment = {},
  preferenceBody = null,
  preferenceCalls = 0;
process.env.MP_ACCESS_TOKEN = "test-not-real";
process.env.MP_WEBHOOK_SECRET = "test-signature-secret";
process.env.PUBLIC_ORIGIN = "https://nexo.test";
const mf = await testRuntime("commerce-test-only");
globalThis.fetch = async (url, init) => {
  const req = new Request(url, init);
  const u = new URL(req.url);
  assert.equal(u.hostname, "api.mercadopago.com");
  if (u.pathname === "/checkout/preferences") {
    preferenceCalls++;
    preferenceBody = await req.json();
    return Response.json({
      init_point: "https://www.mercadopago.com.ar/checkout/mock",
    });
  }
  return Response.json(payment);
};
let n = 0;
const eq = (v, e, label) => {
  assert.deepEqual(v, e, label);
  n++;
  console.log("✓ " + label);
};
let admin = {};
const api = async (path, method = "GET", body, headers = admin) => {
  const res = await mf.dispatchFetch("https://nexo.test/api/" + path, {
    method,
    headers: {
      ...headers,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return {
    status: res.status,
    body: await res.json(),
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
};
const webhook = async ({
  bad = false,
  stamp = Date.now(),
  pid = "101",
} = {}) => {
  const reqId = "request-test",
    ts = String(stamp);
  const sign = createHmac("sha256", "test-signature-secret")
    .update(`id:${pid};request-id:${reqId};ts:${ts};`)
    .digest("hex");
  return mf.dispatchFetch(
    "https://nexo.test/api/payments/webhook?data.id=" + pid,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-signature": `ts=${ts},v1=${bad ? "0".repeat(64) : sign}`,
        "x-request-id": reqId,
      },
      body: JSON.stringify({ type: "payment", data: { id: pid } }),
    },
  );
};
try {
  let r = await api(
    "auth/setup",
    "POST",
    {
      token: "commerce-test-only",
      username: "admin",
      password: "CommerceAdmin123!",
      temporary: true,
    },
    {},
  );
  admin = { cookie: r.cookie };
  eq(r.status, 200, "administrator ready");
  eq(
    (await api("snapshot")).body.actor.mustChangePassword,
    true,
    "temporary administrator must change its password",
  );
  eq(
    (await api("products", "POST", {})).status,
    403,
    "temporary administrator cannot mutate business records",
  );
  r = await api("auth/password", "POST", {
    currentPassword: "CommerceAdmin123!",
    password: "CommerceAdminPermanent123!",
  });
  admin = { cookie: r.cookie };
  eq(r.status, 200, "administrator chooses permanent password");
  const product = {
    sku: "",
    name: "Real notebook",
    category: "Notebooks",
    brand: "Lenovo",
    specs: "16 GB",
    condition: "Usado",
    location: "Private warehouse",
    priceCents: 100000,
    quantity: 5,
    minStock: 1,
    status: "available",
  };
  const p = await api("products", "POST", product);
  eq(p.status, 201, "create genuine inventory");
  await api("products", "POST", {
    ...product,
    sku: "WORKSHOP",
    status: "service",
  });
  await api("products", "POST", {
    ...product,
    sku: "ARCHIVED",
    status: "archived",
  });
  await api("demo", "POST", {});
  r = await api("storefront", "GET", undefined, {});
  eq(r.status, 200, "anonymous storefront works");
  eq(
    r.body.products.length,
    1,
    "public catalog excludes demo, workshop and archived equipment",
  );
  eq(
    "location" in r.body.products[0],
    false,
    "public projection hides warehouse",
  );
  eq(
    "minStock" in r.body.products[0],
    false,
    "public projection hides internal stock rules",
  );
  eq(r.body.onlinePayment, true, "payment option only when configured");
  eq(
    (await api("snapshot", "GET", undefined, {})).status,
    401,
    "management snapshot remains private",
  );
  eq(
    (await api("commerce", "GET", undefined, {})).status,
    401,
    "commerce ledger remains private",
  );
  r = await api(
    "public/apply",
    "POST",
    {
      name: "Seller candidate",
      username: "candidate",
      contact: "seller@example.test",
      experience: "Sales experience",
    },
    {},
  );
  eq(r.status, 201, "candidate may apply");
  eq(
    (
      await api(
        "auth/login",
        "POST",
        { username: "candidate", password: "anything-long" },
        {},
      )
    ).status,
    401,
    "application grants no account or discount",
  );
  let app = (await api("commerce")).body.applications[0];
  eq(
    (
      await api("commerce/applications/" + app.id, "PATCH", {
        status: "approved",
        password: "CandidateTemp123!",
      })
    ).status,
    200,
    "manager approves candidate",
  );
  eq(
    (
      await api("commerce/applications/" + app.id, "PATCH", {
        status: "rejected",
      })
    ).status,
    409,
    "application decision cannot be repeated",
  );
  r = await api(
    "auth/login",
    "POST",
    { username: "candidate", password: "CandidateTemp123!" },
    {},
  );
  let seller = { cookie: r.cookie };
  r = await api(
    "auth/password",
    "POST",
    { currentPassword: "CandidateTemp123!", password: "CandidateFinal123!" },
    seller,
  );
  seller = { cookie: r.cookie };
  let snap = (await api("snapshot", "GET", undefined, seller)).body;
  const memberId = snap.actor.memberId;
  let rules = (await api("commerce")).body.rules;
  eq(
    (
      await api(
        "commerce/rules",
        "PATCH",
        { ...rules, commissionBps: 0 },
        seller,
      )
    ).status,
    403,
    "reseller cannot change commission",
  );
  eq(
    (
      await api("commerce/rules", "PATCH", {
        ...rules,
        holdDays: 0,
        qualifyingSales: 1,
        bronzeSales: 1,
        silverSales: 2,
        goldSales: 3,
        wholesaleEnabled: true,
      })
    ).status,
    200,
    "administrator configures provisional program rules",
  );
  const guest = {
    customer: "Real customer",
    contact: "555-1111",
    email: "buyer@example.test",
    notes: "",
    idempotencyKey: "guest-request-1",
    items: [{ productId: p.body.id, quantity: 1, priceCents: 1 }],
    paymentMethod: "coordinate",
    deliveryMethod: "coordinate",
    referral: memberId,
    commissionBps: 9999,
    discountBps: 9999,
  };
  eq(
    (await api("public/checkout", "POST", { ...guest, mode: "wholesale" }, {}))
      .status,
    403,
    "anonymous cannot obtain wholesale price",
  );
  eq(
    (
      await api(
        "public/checkout",
        "POST",
        { ...guest, mode: "wholesale" },
        seller,
      )
    ).status,
    403,
    "unqualified reseller cannot obtain wholesale price",
  );
  eq(
    (await api("public/checkout", "POST", guest, seller)).status,
    400,
    "logged-in self referral is rejected",
  );
  const sale = await api("public/checkout", "POST", guest, {});
  eq(sale.status, 201, "anonymous customer orders at list price");
  eq(sale.body.totalCents, 100000, "client cannot change price or discount");
  eq(
    (await api("public/checkout", "POST", guest, {})).body.id,
    sale.body.id,
    "guest retry is idempotent",
  );
  const lookup = { code: sale.body.code, email: guest.email };
  eq(
    (
      await api(
        "public/tracking",
        "POST",
        { ...lookup, email: "wrong@example.test" },
        {},
      )
    ).status,
    404,
    "purchase code also requires matching contact",
  );
  let view = (await api("public/tracking", "POST", lookup, {})).body;
  eq("commissionCents" in view, false, "public tracking hides commissions");
  eq(
    view.paymentStatus,
    "unpaid",
    "browser return params cannot approve payment",
  );
  const current = async (id) =>
    (await api("commerce")).body.orders.find((o) => o.orderId === id);
  const act = async (id, action, extra = {}) =>
    api("commerce/orders/" + id, "PATCH", {
      action,
      version: (await current(id)).version,
      ...extra,
    });
  eq(
    (await current(sale.body.id)).commissionCents,
    30000,
    "commission snapshot uses server business rule",
  );
  rules = (await api("commerce")).body.rules;
  await api("commerce/rules", "PATCH", { ...rules, commissionBps: 2500 });
  eq(
    (await current(sale.body.id)).commissionCents,
    30000,
    "rule changes do not rewrite existing earnings",
  );
  eq(
    (await act(sale.body.id, "payout", { reference: "fake" })).status,
    409,
    "commission cannot be paid before eligibility",
  );
  eq(
    (await act(sale.body.id, "deliver")).status,
    400,
    "cannot deliver without paid confirmed stock",
  );
  eq((await act(sale.body.id, "confirm")).status, 200, "manager assigns stock");
  eq(
    (await act(sale.body.id, "paid")).status,
    200,
    "manager records real coordinated payment",
  );
  eq(
    (await act(sale.body.id, "deliver")).status,
    200,
    "delivery starts snapshotted hold period",
  );
  eq(
    (await current(sale.body.id)).commissionState,
    "pending",
    "commission still needs real sale verification",
  );
  await act(sale.body.id, "verify");
  eq(
    (await current(sale.body.id)).commissionState,
    "available",
    "verified collected delivered sale unlocks commission",
  );
  let eligible = (await api("commerce", "GET", undefined, seller)).body
    .eligibility;
  eq(eligible.sales, 1, "qualifying history counts verified completed sale");
  eq(
    eligible.level,
    "Bronce",
    "verified completed sale advances configured reseller level",
  );
  eq(eligible.eligible, false, "history alone does not unlock trade pricing");
  await api("commerce/profiles/" + memberId, "PATCH", {
    wholesaleApproved: true,
    suspended: false,
  });
  eq(
    (await api("commerce", "GET", undefined, seller)).body.eligibility.eligible,
    true,
    "manual approval plus history unlocks commercial price",
  );
  const trade = await api(
    "public/checkout",
    "POST",
    {
      ...guest,
      idempotencyKey: "wholesale-1",
      email: "seller@example.test",
      referral: "",
      mode: "wholesale",
    },
    seller,
  );
  eq(trade.status, 201, "qualified reseller can request trade stock");
  eq(trade.body.totalCents, 70000, "trade price applies snapshotted discount");
  eq(
    (await current(trade.body.id)).commissionCents,
    0,
    "trade discount does not also generate commission",
  );
  await act(sale.body.id, "payout", { reference: "BANK-TRANSFER-123" });
  eq(
    (await current(sale.body.id)).commissionState,
    "paid",
    "manual payout stores transfer reference",
  );
  eq(
    (
      await api(
        "public/returns",
        "POST",
        { ...lookup, reason: "Equipment fault" },
        {},
      )
    ).status,
    201,
    "verified purchase may request full return",
  );
  eq(
    (await current(sale.body.id)).commissionState,
    "review",
    "open return flags paid commission for review",
  );
  const returns = (await api("commerce")).body.returns;
  const ret = returns.find((r) => r.orderId === sale.body.id);
  eq(
    (await api("notifications", "GET", undefined, seller)).body.items.some(
      (i) => i.target === "returns",
    ),
    true,
    "responsible reseller receives private return notice",
  );
  const stock = async () =>
    (await api("snapshot")).body.products.find((x) => x.id === p.body.id);
  const before = (await stock()).quantity;
  eq(
    (
      await api("commerce/returns/" + ret.id, "PATCH", {
        status: "refunded",
        reference: "X",
      })
    ).status,
    409,
    "cannot record refund before receiving return",
  );
  await api("commerce/returns/" + ret.id, "PATCH", {
    status: "approved",
    note: "Coordinate receipt",
  });
  eq(
    (await current(sale.body.id)).commissionState,
    "recoverable",
    "approved return reverses previously paid commission",
  );
  await api("commerce/returns/" + ret.id, "PATCH", {
    status: "received",
    note: "Received",
  });
  eq(
    (await stock()).quantity,
    before + 1,
    "received return restores inventory exactly once",
  );
  eq((await stock()).status, "service", "returned equipment goes to workshop");
  eq(
    (await api("commerce/returns/" + ret.id, "PATCH", { status: "received" }))
      .status,
    409,
    "repeat receipt is rejected",
  );
  eq(
    (await stock()).quantity,
    before + 1,
    "repeat receipt never duplicates stock",
  );
  await api("commerce/returns/" + ret.id, "PATCH", {
    status: "refunded",
    reference: "REFUND-EXTERNAL-123",
  });
  eq(
    (await current(sale.body.id)).paymentStatus,
    "refunded",
    "completed refund stored without issuing external money",
  );
  eq(
    (await api("commerce", "GET", undefined, seller)).body.eligibility.sales,
    0,
    "returned sales no longer qualify for trade access",
  );
  eq(
    (await api("commerce", "GET", undefined, seller)).body.eligibility.level,
    "Inicial",
    "returned sale recalculates reseller level",
  );
  await api("commerce/profiles/" + memberId, "PATCH", {
    wholesaleApproved: true,
    suspended: true,
  });
  eq(
    (
      await api(
        "public/checkout",
        "POST",
        { ...guest, idempotencyKey: "suspended-ref" },
        {},
      )
    ).status,
    400,
    "suspended reseller cannot receive referral credit",
  );
  // A separate single-unit machine verifies assignment and stock release.
  const unit = await api("products", "POST", {
    ...product,
    name: "Unique PC",
    sku: "UNIQUE-PC",
    quantity: 1,
  });
  const uniqueInput = {
    ...guest,
    referral: "",
    items: [{ productId: unit.body.id, quantity: 1 }],
    email: "unique@example.test",
  };
  const a = await api(
      "public/checkout",
      "POST",
      { ...uniqueInput, idempotencyKey: "unique-a" },
      {},
    ),
    b = await api(
      "public/checkout",
      "POST",
      { ...uniqueInput, idempotencyKey: "unique-b" },
      {},
    );
  await act(a.body.id, "confirm");
  eq(
    (await act(b.body.id, "confirm")).status,
    409,
    "two customers cannot be assigned the same unit",
  );
  await act(a.body.id, "cancel");
  eq(
    (await act(a.body.id, "cancel")).status,
    400,
    "repeated cancellation cannot release stock twice",
  );
  eq(
    (await act(b.body.id, "confirm")).status,
    200,
    "released unit can be assigned to another order",
  );
  // Gateway calls are simulated; no money is moved.
  await act(b.body.id, "cancel");
  const mpOrder = await api(
    "public/checkout",
    "POST",
    {
      ...uniqueInput,
      idempotencyKey: "mp-order",
      paymentMethod: "mercadopago",
      items: [{ productId: unit.body.id, quantity: 1 }],
    },
    {},
  );
  const mpLookup = { code: mpOrder.body.code, email: uniqueInput.email };
  eq(
    (await api("public/payment", "POST", mpLookup, {})).status,
    409,
    "no payment link before stock assignment",
  );
  await act(mpOrder.body.id, "confirm");
  eq(
    (await api("public/payment", "POST", mpLookup, {})).status,
    200,
    "confirmed order gets a gateway checkout link",
  );
  eq(
    preferenceBody.items[0].unit_price,
    1000,
    "gateway amount comes from server-side sale lines",
  );
  eq(
    preferenceBody.external_reference,
    mpOrder.body.id,
    "gateway ties payment to exact order",
  );
  await api("public/payment", "POST", mpLookup, {});
  eq(preferenceCalls, 1, "stored checkout link is reused");
  eq(
    (await act(mpOrder.body.id, "paid")).status,
    400,
    "manual approval cannot spoof online payment",
  );
  eq(
    (await act(mpOrder.body.id, "cancel")).status,
    400,
    "issued payment link prevents unsafe stock release",
  );
  payment = {
    id: 101,
    external_reference: mpOrder.body.id,
    currency_id: "ARS",
    transaction_amount: 1000,
    status: "approved",
  };
  eq(
    (await webhook({ bad: true })).status,
    401,
    "forged gateway signature rejected",
  );
  eq(
    (await webhook({ stamp: Date.now() - 3600000 })).status,
    401,
    "expired gateway signature rejected",
  );
  payment.transaction_amount = 1;
  eq((await webhook()).status, 400, "signed but mismatched amount rejected");
  payment.transaction_amount = 1000;
  eq(
    (await webhook()).status,
    200,
    "signed verified matching payment accepted",
  );
  eq(
    (await api("public/tracking", "POST", mpLookup, {})).body.paymentStatus,
    "paid",
    "buyer sees server-verified payment",
  );
  eq((await webhook()).status, 200, "gateway retries are idempotent");
  payment.status = "refunded";
  await webhook();
  eq(
    (await api("public/tracking", "POST", mpLookup, {})).body.paymentStatus,
    "refunded",
    "gateway refund updates financial state",
  );
  payment.status = "approved";
  await webhook();
  eq(
    (await api("public/tracking", "POST", mpLookup, {})).body.paymentStatus,
    "refunded",
    "old approved event cannot resurrect refunded payment",
  );
  console.log(
    `\n${n} commerce checks passed; gateway simulated, no live payment.`,
  );
} finally {
  await mf.dispose();
}
