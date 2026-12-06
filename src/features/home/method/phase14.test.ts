import { test } from "node:test";
import assert from "node:assert/strict";
import { PHASE14, signed, verdict } from "./phase14.ts";

test("the shown Phase 14 numbers reproduce the pre-registered verdict: non-inferior, superiority not shown", () => {
  const { d1, scores, margin } = PHASE14;
  assert.deepEqual(verdict(d1.hi), { nonInferior: true, superior: false });
  assert.ok(d1.lo < d1.diff && d1.diff < d1.hi);
  // 차이 = Hybrid − B2 (반올림 오차 안)
  assert.ok(Math.abs(scores.hybrid - scores.b2 - d1.diff) < 2e-4);
  // 허용 한계까지 여유 0.0014(경계선)
  assert.equal(Number((margin - d1.hi).toFixed(4)), 0.0014);
  // SPY도 우월성 미입증(CI가 0을 포함)
  assert.equal(verdict(PHASE14.spy.hi).superior, false);
});

test("block-length sensitivity: only 10- and 20-day blocks stay under the margin, and only 20 days was pre-registered", () => {
  const pass = PHASE14.blocks.map((b) => [b.block, verdict(b.hi).nonInferior]);
  assert.deepEqual(pass, [[10, true], [20, true], [40, false], [60, false]]);
  assert.deepEqual(PHASE14.blocks.filter((b) => b.preregistered).map((b) => b.block), [20]);
  const pre = PHASE14.blocks.find((b) => b.preregistered)!;
  assert.equal(pre.hi, PHASE14.d1.hi);
  assert.equal(pre.lo, PHASE14.d1.lo);
});

test("regime counts add up to the evaluation days and B2 is better below VIX 15", () => {
  assert.equal(PHASE14.regimes.reduce((n, r) => n + r.n, 0), PHASE14.evalDays);
  const calm = PHASE14.regimes[0];
  assert.ok(calm.b2 < calm.hybrid && calm.b2 < calm.e7);
});

test("signed numbers use the unicode minus and an explicit plus", () => {
  assert.equal(signed(-0.0237), "−0.0237");
  assert.equal(signed(0.0086), "+0.0086");
  assert.equal(signed(0.01, 3), "+0.010");
  assert.equal(signed(0), "0.0000");
});
