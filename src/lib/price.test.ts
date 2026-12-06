import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError, fetchPrices, parseCandles, parsePriceSeries, parseSnapshot, request, retryAfterSeconds } from "./api.ts";

// 테스트 전용 합성 일봉(실제 시세 아님): 평일만, 종가 100부터 0.5씩 증가.
function weekdays(from: string, count: number): string[] {
  const dates: string[] = [];
  for (let t = Date.parse(from); dates.length < count; t += 86400000) {
    const d = new Date(t);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}
function candles(from: string, count: number) {
  return weekdays(from, count).map((date, i) => {
    const close = 100 + i * 0.5;
    return { date, open: close - 0.2, high: close + 1, low: close - 1.2, close, volume: 1_000_000 + i };
  });
}
function series(overrides: Record<string, unknown> = {}) {
  const list = candles("2026-10-01", 6); // 10-01 ~ 10-08
  return {
    symbol: "SPY", currency: "USD", interval: "1day", source: "synthetic", sourceName: "합성 테스트 데이터",
    adjustment: "split_dividend", adjustmentNote: "테스트용", dataDate: "2026-11-02",
    start: "2026-10-08", end: "2026-10-08", lookback: 5, fetchedAt: "2026-11-30T05:00:00Z", stale: false,
    candles: list, ...overrides,
  };
}

test("price series parses every response field and keeps candles ascending", () => {
  const parsed = parsePriceSeries(series());
  assert.equal(parsed.sourceName, "합성 테스트 데이터");
  assert.equal(parsed.adjustment, "split_dividend");
  assert.equal(parsed.dataDate, "2026-11-02");
  assert.equal(parsed.lookback, 5);
  assert.equal(parsed.stale, false);
  assert.equal(parsed.candles.length, 6);
  assert.equal(parsed.candles.at(-1)!.date, "2026-10-08");
  assert.equal(parsePriceSeries(series({ stale: true })).stale, true);
  const { stale: _ignored, ...older } = series();
  assert.equal(parsePriceSeries(older).stale, false, "이전 백엔드처럼 stale이 없으면 false");
  assert.equal(parsePriceSeries(series({ adjustmentNote: "" })).adjustmentNote, "");
  assert.equal(parsePriceSeries(older).licenseScope, null, "이전 백엔드처럼 licenseScope가 없으면 null");
  assert.equal(parsePriceSeries(series({ licenseScope: "internal" })).licenseScope, "internal");
  assert.throws(() => parsePriceSeries(series({ licenseScope: 1 })));
});

test("normal adjustment rounding is accepted and aligned; larger OHLC violations are rejected", () => {
  const list = candles("2026-10-01", 3);
  list[1].high = list[1].close * (1 - 1e-9);
  list[2].low = list[2].open * (1 + 1e-9);
  const parsed = parseCandles(list);
  assert.equal(parsed[1].high, parsed[1].close);
  assert.equal(parsed[2].low, Math.min(parsed[2].open, parsed[2].close));
  const broken = candles("2026-10-01", 3);
  broken[1].high = broken[1].close * (1 - 1e-4);
  assert.throws(() => parseCandles(broken), /형식/);
  const lowAbove = candles("2026-10-01", 3);
  lowAbove[0].low = lowAbove[0].open * 1.001;
  assert.throws(() => parseCandles(lowAbove));
});

test("malformed candles fail: order, duplicates, dates, types, non-positive prices and negative volume", () => {
  const base = () => candles("2026-10-01", 3);
  const cases: ((list: ReturnType<typeof base>) => unknown)[] = [
    (l) => [l[1], l[0], l[2]],
    (l) => [l[0], l[0], l[1]],
    (l) => { l[0].date = "2026-02-30"; return l; },
    (l) => { l[0].date = "2026/10/01"; return l; },
    (l) => { (l[0] as Record<string, unknown>).close = "100"; return l; },
    (l) => { l[0].close = Number.NaN; return l; },
    (l) => { l[0].open = 0; return l; },
    (l) => { l[0].low = -1; return l; },
    (l) => { l[0].volume = -5; return l; },
    (l) => { delete (l[0] as Record<string, unknown>).volume; return l; },
    () => "not-an-array",
  ];
  for (const mutate of cases) assert.throws(() => parseCandles(mutate(base())));
});

test("series metadata must be consistent with the candles", () => {
  const bad: Record<string, unknown>[] = [
    { interval: "1week" },
    { lookback: 4 },
    { lookback: 5.5 },
    { lookback: -1 },
    { start: "2026-10-09", end: "2026-10-08" },
    { end: "2026-10-07", start: "2026-10-07" },
    { dataDate: "2026-10-07" },
    { candles: [] },
    { sourceName: "" },
    { symbol: 1 },
    { fetchedAt: "어제" },
    { stale: "false" },
    { dataDate: "2026-13-01" },
  ];
  for (const override of bad) assert.throws(() => parsePriceSeries(series(override)), Error, JSON.stringify(override));
});

test("snapshot uses the same tolerant candle rule and keeps its strict date checks", () => {
  const prices = candles("2026-10-26", 6);
  prices[5].high = prices[5].close * (1 - 1e-9);
  const analysis = { query: { date: prices[5].date, requested: prices[5].date }, method: "hybrid", method_desc: "", cases: [],
    risk: { n_neighbors: 0, fwd_vol_20d: null, fwd_vol_model: "", fwd_vol_20d_cases: null, crash_prob: null, crash_prob_base_rate: null,
      fwd_return_20d_quantiles: { p10: null, p50: null, p90: null }, fwd_max_drawdown_20d_median: null }, actual: null, disclaimer: "" };
  const parsed = parseSnapshot({ analysis, prices, source: "local", dataDate: prices[5].date });
  assert.equal(parsed.prices[5].high, parsed.prices[5].close);
  assert.throws(() => parseSnapshot({ analysis, prices: [...prices].reverse(), source: "local", dataDate: prices[5].date }));
});

test("API errors keep the message and expose status and code; client timeout is distinguishable", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response(JSON.stringify({ code: "PRICE_PROVIDER_DISABLED", message: "내부 사용 전용" }), { status: 503 })) as typeof fetch;
    await assert.rejects(request("/api/v1/prices", parsePriceSeries), (error: unknown) =>
      error instanceof ApiError && error.message === "내부 사용 전용" && error.status === 503 && error.code === "PRICE_PROVIDER_DISABLED");
    globalThis.fetch = ((_: RequestInfo | URL, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as typeof fetch;
    // AbortSignal.timeout 타이머는 이벤트 루프를 붙잡지 않으므로 테스트 동안만 붙잡아 둔다.
    const keepAlive = setTimeout(() => undefined, 5000);
    try {
      await assert.rejects(request("/api/v1/prices", parsePriceSeries, undefined, 20), (error: unknown) =>
        error instanceof ApiError && error.code === "CLIENT_TIMEOUT");
    } finally {
      clearTimeout(keepAlive);
    }
  } finally {
    globalThis.fetch = original;
  }
});

test("fetchPrices asks by trading-day lookback and refuses a response for another symbol or range", async () => {
  const original = globalThis.fetch;
  const urls: string[] = [];
  try {
    let body: Record<string, unknown> = series();
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      urls.push(String(url));
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;
    const ok = await fetchPrices({ symbol: "SPY", endDate: "2026-10-08", lookback: 5 });
    assert.equal(ok.candles.length, 6);
    assert.equal(urls[0], "/api/v1/prices?symbol=SPY&start=2026-10-08&end=2026-10-08&lookback=5");
    body = series({ symbol: "QQQ" });
    await assert.rejects(fetchPrices({ symbol: "SPY", endDate: "2026-10-08", lookback: 5 }));
    body = series();
    await assert.rejects(fetchPrices({ symbol: "SPY", endDate: "2026-10-09", lookback: 5 }));
    await assert.rejects(fetchPrices({ symbol: "SPY", endDate: "2026-10-08", lookback: 4 }));
    await assert.rejects(fetchPrices({ symbol: "SPY", endDate: "2026-10-8", lookback: 5 }));
  } finally {
    globalThis.fetch = original;
  }
});

test("Retry-After seconds are exposed on API errors; dates, zero and huge values are ignored", async () => {
  assert.equal(retryAfterSeconds("12"), 12);
  assert.equal(retryAfterSeconds(" 5 "), 5);
  for (const bad of [null, "", "0", "abc", "1.5", "Wed, 21 Oct 2026 07:28:00 GMT", "99999"]) assert.equal(retryAfterSeconds(bad), null);
  const original = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response(JSON.stringify({ code: "RATE_LIMITED", message: "요청이 많습니다. 12초 후 다시 시도해 주세요." }),
      { status: 429, headers: { "Retry-After": "12" } })) as typeof fetch;
    await assert.rejects(request("/api/v1/analysis/search", (v) => v), (e: unknown) =>
      e instanceof ApiError && e.status === 429 && e.code === "RATE_LIMITED" && e.retryAfter === 12);
  } finally {
    globalThis.fetch = original;
  }
});
