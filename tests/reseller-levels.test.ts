import test from "node:test";
import assert from "node:assert/strict";
import { resellerLevel } from "../src/shared/reseller-levels";
const rules = { bronzeSales: 5, silverSales: 15, goldSales: 30 };
test("levels use qualifying sale boundaries", () => {
  for (const [count, level] of [
    [0, "Inicial"],
    [4, "Inicial"],
    [5, "Bronce"],
    [14, "Bronce"],
    [15, "Plata"],
    [29, "Plata"],
    [30, "Oro"],
    [100, "Oro"],
  ] as const)
    assert.equal(resellerLevel(count, rules).level, level);
});
test("level progress gives the next target", () =>
  assert.deepEqual(resellerLevel(7, rules), {
    level: "Bronce",
    nextLevel: "Plata",
    nextAt: 15,
    remaining: 8,
  }));
test("highest level has no remaining target", () =>
  assert.equal(resellerLevel(30, rules).nextLevel, null));
test("configurable thresholds do not change commission rates", () => {
  const r = { bronzeSales: 1, silverSales: 2, goldSales: 3 };
  assert.equal(resellerLevel(2, r).level, "Plata");
  assert.equal("commissionBps" in resellerLevel(2, r), false);
});
