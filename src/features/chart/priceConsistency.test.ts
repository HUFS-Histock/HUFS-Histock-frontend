import { test } from "node:test";
import assert from "node:assert/strict";
import type { Analysis, Candle, Health, PriceSeries } from "../../lib/api.ts";
import { PATH_TOLERANCE, checkWindows, diffText, pathDifference } from "./priceConsistency.ts";
import { priceDateText, priceLabels } from "./priceData.ts";
import type { PriceStatus } from "./priceData.ts";

// 테스트 전용 합성 값(실제 시세 아님).
function candles(closes: number[], end = 20): Candle[] {
  return closes.map((close, i) => ({
    date: `2026-10-${String(end - closes.length + 1 + i).padStart(2, "0")}`,
    open: close, high: close + 1, low: close - 1, close, volume: 1000,
  }));
}
const closes = Array.from({ length: 20 }, (_, i) => 100 * (1 + 0.003 * i + 0.002 * Math.sin(i)));
const pathOf = (values: number[]) => values.map((v) => v / values[0] - 1);

test("absolute price level does not matter, only the 20-day cumulative return", () => {
  // 수정주가 기준 시점이 달라 가격 수준이 2% 낮아도 수익률이 같으면 차이 0
  const scaled = closes.map((c) => c * 0.98);
  assert.ok(pathDifference(candles(scaled), pathOf(closes))! < 1e-12);
});

test("a missing dividend adjustment or a shifted trading day exceeds the tolerance", () => {
  // 배당 미반영: 중간 이후 가격이 0.3% 높음(배당락 전 가격 그대로)
  const unadjusted = closes.map((c, i) => (i < 10 ? c * 0.997 : c));
  const unadjustedDiff = pathDifference(candles(unadjusted), pathOf(closes))!;
  assert.ok(unadjustedDiff > PATH_TOLERANCE, `${unadjustedDiff}`);
  // 하루 밀림: 같은 날짜에 하루 전 값
  const shifted = [closes[0], ...closes.slice(0, 19)];
  assert.ok(pathDifference(candles(shifted), pathOf(closes))! > PATH_TOLERANCE);
  // 반올림 수준 차이(1e-6)는 통과
  const rounded = closes.map((c) => Math.round(c * 100) / 100);
  assert.ok(pathDifference(candles(rounded), pathOf(closes))! <= PATH_TOLERANCE);
});

test("windows that cannot be compared are skipped instead of being treated as a match", () => {
  assert.equal(pathDifference(null, pathOf(closes)), null);
  assert.equal(pathDifference(candles(closes), null), null);
  assert.equal(pathDifference(candles(closes.slice(1)), pathOf(closes)), null, "길이가 다르면 대조하지 않는다");
});

test("checkWindows covers the query date and every case with a path", () => {
  const path = pathOf(closes);
  const result = {
    query: { date: "2026-10-20", path },
    cases: [
      { date: "2020-03-16", path },
      { date: "2022-06-16", path: null },
      { date: "2008-10-10", path },
    ],
  } as unknown as Analysis;
  const bad = closes.map((c, i) => (i === 19 ? c * 1.01 : c));
  const windows: Record<string, Candle[]> = {
    "2026-10-20": candles(closes),
    "2020-03-16": candles(bad),
    "2022-06-16": candles(closes),
  };
  const checks = checkWindows(result, (d) => windows[d] ?? null);
  assert.deepEqual(checks.map((c) => [c.date, c.ok]), [["2026-10-20", true], ["2020-03-16", false]]);
  assert.equal(checkWindows(null, () => null).length, 0);
});

test("difference text is in percentage points", () => {
  assert.equal(diffText(0.0042), "0.42%p");
  assert.equal(diffText(0.00001), "0.01%p 미만");
});

const series: PriceSeries = {
  symbol: "SPY", currency: "USD", interval: "1day", source: "synthetic", sourceName: "합성 테스트 데이터", adjustment: "split_dividend",
  adjustmentNote: "", dataDate: "2026-12-05", start: "2026-12-03", end: "2026-12-03", lookback: 0, fetchedAt: "2026-12-06T01:00:00Z",
  stale: false, licenseScope: "internal", candles: candles([100]),
};
const api: { status: PriceStatus } = { status: { kind: "api", series } };
function health(status: string | null, active: string | null = null): Health {
  return {
    status: "ok", date_start: "2008-03-28", date_end: "2026-12-03", data_date: "2026-12-03", stale: false, business_days_behind: 0,
    data_quality: status ? ({ status, active_data_date: active } as unknown as Health["data_quality"]) : null,
  } as Health;
}

test("latest analysis with newer prices separates the two dates; held AI data says so", () => {
  assert.match(priceDateText(api, "2026-12-03", health("ok"))!, /시세는 2026-12-05까지 받았지만 AI 분석 데이터가 2026-12-03까지라/);
  assert.doesNotMatch(priceDateText(api, "2026-12-03", health("ok"))!, /보류/);
  assert.match(priceDateText(api, "2026-12-03", health("held", "2026-12-03"))!, /갱신을 보류하고 마지막 정상 데이터\(2026-12-03\)/);
});

test("no date note for historical analyses, same dates, or non-API price states", () => {
  assert.equal(priceDateText(api, "2020-03-16", health("held")), null, "과거 날짜 분석에서는 시세 최신일과 다른 것이 당연하다");
  assert.equal(priceDateText({ status: { kind: "api", series: { ...series, dataDate: "2026-12-03" } } }, "2026-12-03", health("ok")), null);
  assert.equal(priceDateText({ status: { kind: "unavailable", code: "PRICE_PROVIDER_NOT_CONFIGURED" } }, "2026-12-03", health("held")), null);
  assert.equal(priceDateText(api, "2026-12-03", null), null);
});

test("internal-only license is labeled; display license and older backends are not", () => {
  assert.match(priceLabels({ kind: "api", series }).badge, / · 내부 검증용$/);
  assert.doesNotMatch(priceLabels({ kind: "api", series: { ...series, licenseScope: "display" } }).badge, /내부 검증용/);
  assert.doesNotMatch(priceLabels({ kind: "api", series: { ...series, licenseScope: null } }).badge, /내부 검증용/);
});
