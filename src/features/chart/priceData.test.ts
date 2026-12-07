import { test } from "node:test";
import assert from "node:assert/strict";
import type { Candle, PriceSeries } from "../../lib/api.ts";
import {
  CASE_LOOKBACK, DISABLED, MAIN_LOOKBACK, NOT_CONFIGURED, findWindow, priceLabels, priceRequest, priceStatus, snapshotMode,
} from "./priceData.ts";
import type { PriceEntry } from "./priceData.ts";

// 테스트 전용 합성 일봉(실제 시세 아님).
function block(dates: string[]): Candle[] {
  return dates.map((date, i) => ({ date, open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i, volume: 1000 + i }));
}
const meta: PriceSeries = {
  symbol: "SPY", currency: "USD", interval: "1day", source: "synthetic", sourceName: "합성 테스트 데이터", adjustment: "split_dividend",
  adjustmentNote: "", dataDate: "2026-11-27", start: "2026-11-02", end: "2026-11-02", lookback: 0, fetchedAt: "2026-11-30T05:00:00Z",
  stale: false, licenseScope: null, candles: block(["2026-11-02"]),
};

test("request keys separate dates and lookbacks; the main request covers 120-day MA on a 120-day view", () => {
  assert.equal(priceRequest("2026-11-02", MAIN_LOOKBACK).key, "SPY|2026-11-02|239");
  assert.notEqual(priceRequest("2026-11-02", MAIN_LOOKBACK).key, priceRequest("2026-11-02", CASE_LOOKBACK).key);
  assert.equal(MAIN_LOOKBACK + 1, 120 + 119 + 1);
  assert.equal(CASE_LOOKBACK + 1, 21);
});

test("windows come from one block only, so a gap between separately fetched blocks is never bridged", () => {
  const a = block(["2026-03-02", "2026-03-03", "2026-03-04"]);
  const b = block(["2026-03-06", "2026-03-09", "2026-03-10"]); // 03-05가 빠진 별도 블록
  assert.deepEqual(findWindow([a, b], "2026-03-09", 2)?.map((c) => c.date), ["2026-03-06", "2026-03-09"]);
  assert.equal(findWindow([a, b], "2026-03-06", 3), null, "다른 블록의 일봉을 이어 붙이지 않는다");
  assert.equal(findWindow([a, b], "2026-03-11", 1), null, "기준일 이후 일봉은 만들지 않는다");
  assert.deepEqual(findWindow([a, b], "2026-03-04", 3)?.map((c) => c.date), ["2026-03-02", "2026-03-03", "2026-03-04"]);
});

test("local snapshot is a development-only fallback: never for disabled, failures or production", () => {
  const error = (code: string | null): PriceEntry => ({ state: "error", status: 503, code, message: "x" });
  const base = { dev: true, hasSnapshot: true, analysisSource: "live" as const };
  assert.equal(snapshotMode({ ...base, main: error(NOT_CONFIGURED) }), "not-configured");
  assert.equal(snapshotMode({ ...base, analysisSource: "snapshot", main: undefined }), "explicit");
  assert.equal(snapshotMode({ ...base, main: error(DISABLED) }), false);
  assert.equal(snapshotMode({ ...base, main: error("PRICE_PROVIDER_TIMEOUT") }), false);
  assert.equal(snapshotMode({ ...base, main: error(null) }), false);
  assert.equal(snapshotMode({ ...base, main: { state: "loading" } }), false);
  assert.equal(snapshotMode({ ...base, dev: false, main: error(NOT_CONFIGURED) }), false);
  assert.equal(snapshotMode({ ...base, dev: false, analysisSource: "snapshot", main: undefined }), false);
  assert.equal(snapshotMode({ ...base, hasSnapshot: false, main: error(NOT_CONFIGURED) }), false);
});

test("status separates idle, loading, external API, local snapshot, unavailable and failed", () => {
  assert.equal(priceStatus(undefined, false, false).kind, "idle");
  assert.equal(priceStatus(undefined, false, true).kind, "loading");
  assert.equal(priceStatus({ state: "loading" }, false, true).kind, "loading");
  assert.equal(priceStatus({ state: "ok", series: meta }, false, true).kind, "api");
  assert.deepEqual(priceStatus({ state: "error", status: 503, code: DISABLED, message: "" }, false, true), { kind: "unavailable", code: DISABLED });
  assert.deepEqual(priceStatus({ state: "error", status: 503, code: NOT_CONFIGURED, message: "" }, false, true), { kind: "unavailable", code: NOT_CONFIGURED });
  assert.equal(priceStatus({ state: "error", status: 503, code: NOT_CONFIGURED, message: "" }, "not-configured", true).kind, "snapshot");
  assert.deepEqual(priceStatus({ state: "error", status: 504, code: "PRICE_PROVIDER_TIMEOUT", message: "시간 초과" }, false, true),
    { kind: "error", code: "PRICE_PROVIDER_TIMEOUT", message: "시간 초과", retryUntil: null });
  assert.equal(priceStatus({ state: "error", status: 429, code: "RATE_LIMITED", message: "", retryUntil: 5000 }, false, true).kind, "error");
  assert.deepEqual((priceStatus({ state: "error", status: 429, code: "RATE_LIMITED", message: "", retryUntil: 5000 }, false, true) as { retryUntil: number }).retryUntil, 5000);
});

test("labels name the provider, adjustment and price data date, and flag stale or failed data", () => {
  const api = priceLabels({ kind: "api", series: meta });
  assert.match(api.badge, /합성 테스트 데이터 · 분할·배당 수정주가 · 실시간 아님$/);
  assert.match(api.footer, /시세 최신 2026-11-27/);
  assert.equal(api.sidebar, "외부 시세 종가 기준");
  assert.equal(api.notice, null);
  const stale = priceLabels({ kind: "api", series: { ...meta, stale: true } });
  assert.match(stale.badge, /이전 수신본/);
  assert.match(stale.notice ?? "", /새 데이터를 받지 못해 \d{4}-\d{2}-\d{2} \d{2}:\d{2}에 받은 데이터/);
  assert.match(priceLabels({ kind: "snapshot", reason: "not-configured" }).notice ?? "", /개발용 로컬 저장본/);
  assert.equal(priceLabels({ kind: "snapshot", reason: "explicit" }).notice, null);
  assert.match(priceLabels({ kind: "unavailable", code: DISABLED }).emptyNote, /이용 조건/);
  assert.equal(priceLabels({ kind: "unavailable", code: DISABLED }).footer, "미제공");
  const failed = priceLabels({ kind: "error", code: null, message: "서버에 연결할 수 없습니다.", retryUntil: null });
  assert.equal(failed.retry, true);
  assert.match(failed.notice ?? "", /서버에 연결할 수 없습니다/);
  for (const status of [{ kind: "idle" }, { kind: "loading" }, { kind: "error", code: null, message: "", retryUntil: null }] as const)
    assert.match(priceLabels(status).emptyNote, /시작값을 100으로 맞춘 누적 수익률/);
});
