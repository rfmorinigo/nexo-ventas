import test from "node:test";
import assert from "node:assert/strict";
import {
  amountAtRate,
  commissionState,
  parseRules,
} from "../src/modules/commerce/rules";
const ready = {
  channel: "retail",
  paymentStatus: "paid",
  fulfillment: "delivered",
  eligibleAt: "2026-11-01T00:00:00.000Z",
  verified: true,
  commissionPaidAt: null,
};
test("commission is rounded in integer cents", () => {
  assert.equal(amountAtRate(99999, 3000), 30000);
  assert.equal(amountAtRate(100000, 2500), 25000);
});
test("commercial purchases do not accrue commissions", () =>
  assert.equal(
    commissionState({ ...ready, channel: "wholesale" }, undefined),
    "pending",
  ));
test("commission waits for completed verified delivery and the hold window", () => {
  for (const patch of [
    { paymentStatus: "unpaid" },
    { fulfillment: "pending" },
    { verified: false },
    { eligibleAt: "2099-01-01T00:00:00.000Z" },
  ])
    assert.equal(commissionState({ ...ready, ...patch }, undefined), "pending");
  assert.equal(commissionState(ready, undefined), "available");
});
test("open return blocks unpaid earnings even before hold window", () =>
  assert.equal(
    commissionState({ ...ready, eligibleAt: null }, "pending"),
    "blocked",
  ));
test("cancelled purchase voids earnings before delivery", () =>
  assert.equal(
    commissionState(
      { ...ready, fulfillment: "cancelled", eligibleAt: null },
      undefined,
    ),
    "void",
  ));
test("approved returns reverse unpaid earnings and flag paid earnings for recovery", () => {
  assert.equal(commissionState(ready, "approved"), "void");
  assert.equal(
    commissionState({ ...ready, commissionPaidAt: "date" }, "approved"),
    "recoverable",
  );
  assert.equal(
    commissionState({ ...ready, commissionPaidAt: "date" }, "pending"),
    "review",
  );
});
test("rejected return allows otherwise eligible settlement", () =>
  assert.equal(commissionState(ready, "rejected"), "available"));
test("rules enforce bounds and versioned updates", () => {
  const r = {
    commissionBps: 3000,
    wholesaleDiscountBps: 3000,
    qualifyingSales: 5,
    holdDays: 14,
    wholesaleEnabled: false,
    version: 1,
  };
  assert.equal(parseRules(r).commissionBps, 3000);
  for (const patch of [
    { commissionBps: 10000 },
    { holdDays: -1 },
    { qualifyingSales: 0 },
    { version: 0 },
    { wholesaleEnabled: "yes" },
  ])
    assert.throws(() => parseRules({ ...r, ...patch }));
});
