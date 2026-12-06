import { test } from "node:test";
import assert from "node:assert/strict";
import type { AfterPath, Analysis, Candle, Case } from "../../lib/api.ts";
import { parseAnalysis } from "../../lib/api.ts";
import { CASE_LOOKBACK, caseRequest, followingCandles, queryAfterRequest } from "./priceData.ts";
import {
  OUTCOME_TOLERANCE, PATH_TOLERANCE, afterDifference, afterDrawdown, afterMatchesOutcome, checkAfters,
} from "./priceConsistency.ts";
import { CASE_COLORS, afterState, chartAfter, currentAfterText, flowSeries, medianPath, niceTicks } from "./afterView.ts";
import { dateTicks } from "./chartMath.ts";

// 테스트 전용 합성 값(실제 시세 아님). 거래일은 2026-03 평일, 03-06(금)은 휴장으로 가정해 뺐다.
const DAYS = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-09", "2026-03-10", "2026-03-11"];
function block(closes: number[], dates = DAYS): Candle[] {
  return closes.map((close, i) => ({ date: dates[i], open: close, high: close + 1, low: close - 1, close, volume: 1000 }));
}
function after(returns: number[], horizon = returns.length, dates = DAYS.slice(1, 1 + returns.length)): AfterPath {
  return { dates, returns, observed: returns.length, horizon };
}
const closes = [100, 102, 99, 101, 104, 103, 105];
const fromD0 = (cs: number[]) => cs.slice(1).map((c) => c / cs[0] - 1);

test("path_after parses as optional explanation: valid case/query paths, nulls for old or broken input, analysis kept", () => {
  const raw = (caseAfter: unknown, queryAfter: unknown) => ({
    query: { date: "2026-03-11", requested: "2026-03-11", path_after: queryAfter },
    method: "hybrid", method_desc: "", disclaimer: "",
    cases: [{ date: "2026-03-02", similarity: 0.9, fwd_return_20d: 0.01, fwd_vol_20d: 0.1, fwd_max_drawdown_20d: -0.02, crash: false,
      explain: { path_after: caseAfter } }],
    risk: { n_neighbors: 10, fwd_vol_20d: null, fwd_vol_model: "HAR-X", fwd_vol_20d_cases: null, crash_prob: null, crash_prob_base_rate: null,
      fwd_return_20d_quantiles: { p10: null, p50: null, p90: null }, fwd_max_drawdown_20d_median: null },
    actual: null,
  });
  const ok = { dates: ["2026-03-03", "2026-03-04"], spy_cum_return: [0.01, -0.02], observed: 2, horizon: 20 };
  const pending = { dates: [], spy_cum_return: [], observed: 0, horizon: 20 };
  const parsed = parseAnalysis(raw(ok, pending));
  assert.deepEqual(parsed.cases[0].after, { dates: ok.dates, returns: ok.spy_cum_return, observed: 2, horizon: 20 });
  assert.deepEqual(parsed.query.after, { dates: [], returns: [], observed: 0, horizon: 20 });
  assert.equal(parseAnalysis(raw(undefined, undefined)).cases[0].after, null, "이전 AI(필드 없음)");
  const broken: unknown[] = [
    { ...ok, dates: ["2026-03-04", "2026-03-03"] },                 // 오름차순 아님
    { ...ok, dates: ["2026-03-02", "2026-03-04"] },                 // D0와 같은 날
    { ...ok, observed: 3 },                                          // 길이 불일치
    { ...ok, spy_cum_return: [0.01, -1] },                           // −100% 이하
    { ...ok, horizon: 1 },                                           // observed > horizon
    { ...ok, dates: ["2026-03-03", "2026-03-12"] },                  // 질의일(03-11)보다 늦게 끝남 → 질의 시점에 몰랐던 값
    { ...ok, spy_cum_return: [0.01, "x"] },
    "broken",
  ];
  for (const bad of broken) {
    const p = parseAnalysis(raw(bad, pending));
    assert.equal(p.cases[0].after, null, JSON.stringify(bad));
    assert.equal(p.cases[0].similarity, 0.9, "핵심 분석은 그대로");
  }
});

test("case requests cover input window plus after window in one call on real trading days; query after only when observed", () => {
  const c = { date: "2026-03-02", after: after([0.01, 0.02, 0.03]) };
  assert.deepEqual(caseRequest(c), { key: `SPY|2026-03-05|${CASE_LOOKBACK + 3}`, endDate: "2026-03-05", lookback: CASE_LOOKBACK + 3 });
  assert.deepEqual(caseRequest({ date: "2026-03-02", after: null }), { key: `SPY|2026-03-02|${CASE_LOOKBACK}`, endDate: "2026-03-02", lookback: CASE_LOOKBACK });
  assert.equal(queryAfterRequest(after([], 20)), null, "최신 기준일(관측 전)은 요청하지 않는다");
  assert.equal(queryAfterRequest(null), null);
  // 휴장일(03-06)을 건너뛴 실제 거래일의 마지막 날로 끝난다(달력 +n일 아님).
  assert.equal(queryAfterRequest(after([0.01, 0.02, 0.03, 0.04], 20))?.endDate, "2026-03-09");
});

test("following candles come from one block and need D0 plus n candles", () => {
  const a = block(closes.slice(0, 3)), b = block(closes);
  assert.equal(followingCandles([a], "2026-03-02", 3), null);
  const found = followingCandles([a, b], "2026-03-02", 3)!;
  assert.equal(found.base.date, "2026-03-02");
  assert.deepEqual(found.next.map((x) => x.date), ["2026-03-03", "2026-03-04", "2026-03-05"]);
  assert.equal(followingCandles([b], "2026-03-12", 1), null);
});

test("after drawdown starts from D0 and AI after paths must agree with the 20-day outcome", () => {
  assert.equal(afterDrawdown([0.02, -0.01, 0.04]), (0.99 / 1.02) - 1);
  assert.equal(afterDrawdown([0.01, 0.02]), 0, "D0 아래로 내려가지 않으면 0");
  assert.ok(Math.abs(afterDrawdown([-0.03, 0.01]) + 0.03) < 1e-12, "첫날부터 D0 대비 하락");
  const full = after([0.02, -0.01, 0.04], 3);
  assert.ok(afterMatchesOutcome(full, { fwd_return_20d: 0.04, fwd_max_drawdown_20d: 0.99 / 1.02 - 1 }));
  assert.ok(!afterMatchesOutcome(full, { fwd_return_20d: 0.04 + 10 * OUTCOME_TOLERANCE, fwd_max_drawdown_20d: 0.99 / 1.02 - 1 }));
  assert.ok(!afterMatchesOutcome(full, { fwd_return_20d: 0.04, fwd_max_drawdown_20d: -0.5 }));
  assert.ok(afterMatchesOutcome(after([0.02], 3), { fwd_return_20d: 0.9, fwd_max_drawdown_20d: -0.9 }), "부분 관측은 결과값과 대조하지 않는다");
  assert.ok(afterMatchesOutcome(full, null));
});

test("after candles must match the AI trading days exactly and its returns within the tolerance", () => {
  const b = block(closes);
  const path = after(fromD0(closes).slice(0, 4), 20);
  assert.deepEqual(afterDifference(b[0], b.slice(1, 5), path), { maxDiff: 0, ok: true, reason: "ok" });
  // 수정주가 기준 시점 차이로 가격 수준이 달라도 D0 대비 수익률이 같으면 일치
  const scaled = block(closes.map((c) => c * 0.97));
  assert.ok(afterDifference(scaled[0], scaled.slice(1, 5), path).maxDiff! < 1e-12);
  // 휴장일을 영업일로 채운 일봉(03-06 포함)은 거래일 불일치
  const withHoliday = block(closes, ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-06", "2026-03-09", "2026-03-10"]);
  assert.deepEqual(afterDifference(withHoliday[0], withHoliday.slice(1, 5), after(fromD0(closes).slice(0, 4), 20, DAYS.slice(1, 5))),
    { maxDiff: null, ok: false, reason: "dates" });
  // 배당 미반영처럼 이후 가격이 0.3% 높으면 허용 오차를 넘는다
  const unadjusted = block(closes.map((c, i) => (i >= 3 ? c * 1.003 : c)));
  const off = afterDifference(unadjusted[0], unadjusted.slice(1, 5), path);
  assert.equal(off.ok, false);
  assert.equal(off.reason, "values");
  assert.ok(off.maxDiff! > PATH_TOLERANCE);
});

test("checkAfters compares observed query and case after windows that were fetched, skipping the rest", () => {
  const b = block(closes);
  const result = {
    query: { date: "2026-03-02", after: after(fromD0(closes).slice(0, 3), 20) },
    cases: [
      { date: "2026-03-03", after: after(fromD0(closes.slice(1)).slice(0, 2), 20, DAYS.slice(2, 4)) },
      { date: "2026-03-04", after: null },
      { date: "2026-02-02", after: after([0.01], 20, ["2026-02-03"]) },  // 받지 않은 구간 → 대조하지 않음
    ],
  } as unknown as Analysis;
  const checks = checkAfters(result, (d0, n) => followingCandles([b], d0, n));
  assert.deepEqual(checks.map((c) => [c.date, c.ok]), [["2026-03-02", true], ["2026-03-03", true]]);
  assert.deepEqual(checkAfters(null, () => null), []);
});

test("chart after labels never present the unobserved future as data", () => {
  const source = (p: AfterPath, returns: number[] | null = p.returns) => ({ path: p, returns, candles: null, issue: null });
  assert.equal(afterState(after([], 20)), "pending");
  assert.equal(afterState(after([0.01], 20)), "partial");
  assert.equal(afterState(after(Array(20).fill(0.01), 20, Array(20).fill("2026-03-03"))), "complete");
  const pending = chartAfter(source(after([], 20)), "current")!;
  assert.equal(pending.label, "이후 20거래일");
  assert.equal(pending.pendingLabel, "관측 전 · 아직 알 수 없는 구간");
  assert.deepEqual(pending.dates, []);
  const partial = chartAfter(source(after([0.01, 0.02, 0.03], 20)), "current")!;
  assert.equal(partial.label, "이후 3/20거래일 관측");
  assert.equal(partial.pendingLabel, "미확정 · 관측 전");
  assert.equal(chartAfter(source(after([0.01], 1)), "past")!.label, "이후 1거래일 · 실제 결과");
  assert.match(chartAfter(source(after([0.01], 20), null), "past")!.label, /데이터 불일치/);
  assert.equal(chartAfter(null, "past"), null);
  assert.match(currentAfterText(after([], 20))!, /관측 전.*예측값을 그리지 않아요/);
  assert.match(currentAfterText(after([0.01, 0.02], 20))!, /2거래일만 관측.*2026-03-04까지.*18거래일은 미확정/);
  assert.equal(currentAfterText(null), null);
});

test("Top 5 flows keep colors on rank slots, start at D0 = 0, and the median is per trading day", () => {
  const cases = ["2026-01-02", "2025-06-02", "2024-03-01"].map((date, i) => ({ date, similarity: 0.9 - i / 10, fwd_return_20d: 0.01 * i, fwd_max_drawdown_20d: -0.01 } as Case));
  const flows = flowSeries(cases, (d) => (d === "2025-06-02" ? null : { path: after([0.01, 0.03]), returns: [0.01, 0.03], candles: null, issue: null }));
  assert.deepEqual(flows.map((f) => f.color), CASE_COLORS.slice(0, 3));
  assert.deepEqual(flows[0].values, [0, 0.01, 0.03]);
  assert.equal(flows[1].values, null, "이후 흐름이 없거나 AI 대조 실패면 선 없이 숫자만");
  assert.equal(flows[2].finalReturn, 0.02);
  assert.deepEqual(medianPath([[0, 0.01, 0.05], [0, -0.02, 0.01], [0, 0.03, -0.04]]), [0, 0.01, 0.01]);
  assert.deepEqual(medianPath([[0, 0.02], [0, 0.04]]), [0, 0.03]);
  assert.deepEqual(medianPath([]), []);
});

test("flow axis ticks are round steps that include 0%, and the after-window date axis skips empty and crowded labels", () => {
  const close = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-12);
  assert.ok(close(niceTicks(-0.076, 0.106), [-0.1, -0.05, 0, 0.05, 0.1, 0.15]), "−7.6%~+10.6% → 5%p 간격");
  assert.ok(close(niceTicks(0.004, 0.018), [0, 0.005, 0.01, 0.015, 0.02]), "모두 양수여도 0%를 포함");
  assert.ok(close(niceTicks(-0.002, -0.001), [-0.005, 0]), "범위가 아주 좁으면 0.5%p 간격");
  for (const [lo, hi] of [[-0.3, 0.02], [-0.01, 0.4], [-0.12, 0.09]]) {
    const ticks = niceTicks(lo, hi);
    assert.ok(ticks[0] <= lo && ticks.at(-1)! >= hi && ticks.includes(0), `${lo}~${hi} 범위·0% 포함`);
    assert.ok(ticks.length >= 3 && ticks.length <= 7, `${lo}~${hi} 눈금 ${ticks.length}개`);
  }
  // 40칸(입력 20 + 이후 20, 이후는 3거래일만 관측): 날짜 없는 칸은 건너뛰고, 첫 주가 3칸 이하로 짧으면 첫 날짜를 쓰지 않는다(다음 주 눈금과 겹침).
  const dates = ["2026-11-05", "2026-11-06", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13",
    "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-23", "2026-11-24", "2026-11-25",
    "2026-11-27", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08",
    ...Array(17).fill("")];
  const ticks = dateTicks(dates, 0, 40);
  assert.deepEqual(ticks.map((t) => t.text), ["11/9", "11/16", "11/23", "11/30", "12/7"]);
  assert.ok(ticks.every((t) => dates[t.index] !== ""));
  // 첫 주가 4칸 이상이면 첫 날짜도 표시
  assert.equal(dateTicks(["2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-09"], 0, 20)[0].text, "11/3");
});
