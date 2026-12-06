import { test } from "node:test";
import assert from "node:assert/strict";
import type { Analysis, Case } from "../../lib/api.ts";
import {
  crashBasis,
  volatilityAvailability,
  diffBarWidth,
  divergingBar,
  featureRows,
  featureValue,
  methodExplanation,
  scoreText,
  similarityGrade,
  similarityParts,
} from "./evidence.ts";
import { methodLabel } from "./methods.ts";

function caseOf(overrides: Partial<Case> = {}): Case {
  return {
    date: "2018-10-15",
    similarity: 0.721,
    path: null,
    after: null,
    summary: null,
    fwd_return_20d: -0.007,
    fwd_vol_20d: 0.22,
    fwd_max_drawdown_20d: -0.059,
    crash: true,
    vix: 21.3,
    realized_vol_20d: 0.157,
    similarity_stats: 0.835,
    similarity_pattern: 0.608,
    features: null,
    similar: [],
    different: [],
    ...overrides,
  };
}
function riskOf(overrides: Partial<Analysis["risk"]> = {}): Analysis["risk"] {
  return {
    n_neighbors: 10,
    fwd_vol_20d: 0.145,
    fwd_vol_model: "HAR-X",
    fwd_vol_20d_cases: 0.13,
    crash_prob: 0.245,
    crash_prob_base_rate: 0.242,
    crash_prob_harx: 0.24,
    crash_prob_cases: 0.261,
    crash_prob_model: "0.75·HAR-X + 0.25·사례",
    fwd_return_20d_quantiles: { p10: -0.05, p50: 0.017, p90: 0.05 },
    fwd_max_drawdown_20d_median: -0.024,
    ...overrides,
  };
}

test("grade boundaries match the AI explain rule and never guess without diff_sd", () => {
  assert.equal(similarityGrade(0), "similar");
  assert.equal(similarityGrade(0.4999), "similar");
  assert.equal(similarityGrade(0.5), "neutral");
  assert.equal(similarityGrade(1.0), "neutral");
  assert.equal(similarityGrade(1.0001), "different");
  assert.equal(similarityGrade(null), null);
});
test("crash basis reports the server model, falls back to case-only without HAR-X and never recomputes", () => {
  const combined = crashBasis(riskOf());
  assert.equal(combined.mode, "combined");
  assert.equal(combined.model, "0.75·HAR-X + 0.25·사례");
  assert.equal(combined.final, 0.245);
  const early = crashBasis(riskOf({ crash_prob_harx: null, crash_prob: 0.613, crash_prob_cases: 0.613 }));
  assert.equal(early.mode, "cases-only");
  assert.equal(early.final, 0.613);
  assert.equal(crashBasis(riskOf({ crash_prob_harx: null, crash_prob_cases: null })).mode, "unknown");
  assert.equal(crashBasis(riskOf({ crash_prob_base_rate: 0 })).mode, "combined");
});
test("score roles follow each method; cosine scores keep sign and are not percentages", () => {
  const c = caseOf({ similarity_pattern: -0.25 });
  assert.deepEqual(
    [similarityParts("hybrid", c).statsRole, similarityParts("hybrid", c).patternRole],
    ["used", "used"],
  );
  assert.deepEqual(
    [similarityParts("e7_cnn", c).statsRole, similarityParts("e7_cnn", c).patternRole],
    ["reference", "used"],
  );
  assert.deepEqual(
    [similarityParts("summary", c).statsRole, similarityParts("summary", c).patternRole],
    ["used", "reference"],
  );
  assert.equal(similarityParts("future", c).statsRole, "unknown");
  assert.match(methodExplanation("e7_cnn"), /CNN 패턴\(E7\) 점수입니다/);
  assert.equal(scoreText(-0.25), "−0.250");
  assert.equal(scoreText(0.7214), "0.721");
  assert.equal(scoreText(null), "—");
  assert.deepEqual(divergingBar(-0.5), { left: 25, width: 25 });
  assert.deepEqual(divergingBar(0.8), { left: 50, width: 40 });
  assert.deepEqual(divergingBar(1.2), { left: 50, width: 50 });
});
test("indicator values keep their own units and summary markers", () => {
  assert.equal(featureValue("vix", 19.42), "19.4");
  assert.equal(featureValue("rv20", 0.11351534303606726), "11.4%");
  assert.equal(featureValue("ret20", -0.0293), "−2.9%");
  assert.equal(featureValue("dd", -0.0346), "−3.5%");
  assert.equal(featureValue("vix_ratio", 0.9345), "0.93");
  assert.equal(featureValue("dgs2", 4.56), "4.56%");
  assert.equal(featureValue("term", 0.38), "+0.38%p");
  assert.equal(featureValue("term", -0.5), "−0.50%p");
  assert.equal(featureValue("cpi", 3.717), "3.7%");
  assert.equal(featureValue("unknown", 1.234), "1.23");
  assert.equal(featureValue("vix", null), "미제공");
  const rows = featureRows(
    caseOf({
      features: [
        { key: "vix", label: "VIX", query: 19.4, case: 21.3, diff_sd: 0.21, text: null },
        { key: "cpi", label: "물가", query: 3.7, case: 2.6, diff_sd: null, text: null },
        { key: "dgs2", label: "2년 금리", query: 4.6, case: 2.9, diff_sd: 1.11, text: null },
      ],
      similar: ["vix"],
      different: ["dgs2"],
    }),
  );
  assert.deepEqual(rows.map((r) => [r.grade, r.inSummary]), [
    ["similar", "similar"],
    [null, null],
    ["different", "different"],
  ]);
  assert.equal(featureRows(caseOf()).length, 0);
  assert.equal(diffBarWidth(4.5), 100);
  assert.equal(diffBarWidth(1.5), 50);
});
test("method labels reuse the selector names and fall back to the server key", () => {
  assert.equal(methodLabel("hybrid"), "하이브리드");
  assert.equal(methodLabel("e7_cnn"), "CNN 패턴");
  assert.equal(methodLabel("summary"), "통계 요약");
  assert.equal(methodLabel("new_method"), "new_method");
});

test("HAR-X volatility gap: both HAR-X values missing means insufficient history; one-sided gaps are not explained", () => {
  const base = { fwd_vol_20d: 0.2, crash_prob_harx: 0.3 } as Parameters<typeof volatilityAvailability>[0];
  assert.equal(volatilityAvailability(base), "available");
  assert.equal(volatilityAvailability({ ...base, fwd_vol_20d: null, crash_prob_harx: null }), "insufficient-history");
  assert.equal(volatilityAvailability({ ...base, fwd_vol_20d: null }), "unknown");
  assert.equal(volatilityAvailability({ ...base, crash_prob_harx: null }), "available");
});
