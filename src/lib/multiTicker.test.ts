import { test } from "node:test";
import assert from "node:assert/strict";
import { healthUrl, parseAnalysis, parseHealthFor, parseTickers, search } from "./api.ts";
import { DEFAULT_TICKER, displayInput, hasLoadingTicker, instrument, matchTickers, normalizeTicker } from "./tickers.ts";
import { caseRequest, priceRequest, priceStatus, queryAfterRequest, UNSUPPORTED_SYMBOL } from "../features/chart/priceData.ts";

// Phase 15 다중 종목: 종목 규칙·검색·응답 종목 검증·요청 키 분리(테스트 전용 합성 값, 실제 시세 아님).

const row = (ticker: string, extra: Record<string, unknown> = {}) => ({
  ticker,
  name: ticker === "SPY" ? "SPDR S&P 500 ETF Trust" : "Invesco QQQ Trust, Series 1",
  name_ko: ticker === "SPY" ? "S&P 500 추종 ETF" : "나스닥 100 추종 ETF",
  exchange: ticker === "SPY" ? "NYSE Arca" : "NASDAQ",
  currency: "USD",
  aliases: ticker === "SPY" ? ["S&P 500", "SPDR", "에스앤피 500"] : ["Nasdaq-100", "나스닥 100", "Invesco QQQ"],
  cnn_vol_index: { key: "vix", label: "VIX" },
  harx_vol_index: ticker === "SPY" ? { key: "vix", label: "VIX" } : { key: "vxn", label: "VXN" },
  status: "ready",
  date_start: "2008-03-28",
  date_end: ticker === "SPY" ? "2026-12-03" : "2026-12-04",
  data_quality: "ok",
  methods: ["hybrid", "e7_cnn", "summary"],
  default_method: "hybrid",
  ...extra,
});
const list = () => parseTickers({ default: "SPY", tickers: [row("SPY"), row("QQQ")] });

test("ticker format: trim and upper-case, empty means the default, anything else is rejected before any request", () => {
  assert.equal(normalizeTicker(" qqq "), "QQQ");
  assert.equal(normalizeTicker(null), DEFAULT_TICKER);
  assert.equal(normalizeTicker("   "), DEFAULT_TICKER);
  assert.equal(normalizeTicker("brk-b"), "BRK-B");
  for (const bad of ["qq q", "<script>", "TOOLONG", "SPY;DROP", "../x", "123", "BRK.B", "Q-QQ"]) assert.equal(normalizeTicker(bad), null, bad);
  assert.equal(displayInput("<b>very-long-input-text</b>"), "<b>very-long…", "12자까지만 다시 보여 준다");
  assert.equal(displayInput("A\u0000B\u007f"), "AB");
});

test("search matches tickers, official names and confirmed Korean/English aliases; unsupported names match nothing", () => {
  const { tickers } = list();
  const first = (q: string) => matchTickers(tickers, q).map((m) => m.info.ticker);
  assert.deepEqual(first(""), ["SPY", "QQQ"]);
  assert.deepEqual(first("qqq"), ["QQQ"]);
  assert.deepEqual(first("Q"), ["QQQ"]);
  assert.deepEqual(first("나스닥100"), ["QQQ"]);
  assert.deepEqual(first("나스닥 100"), ["QQQ"]);
  assert.deepEqual(first("nasdaq 100"), ["QQQ"]);
  assert.deepEqual(first("invesco"), ["QQQ"]);
  assert.deepEqual(first("s&p500"), ["SPY"]);
  assert.deepEqual(first("에스앤피"), ["SPY"]);
  assert.deepEqual(first("spdr"), ["SPY"]);
  assert.deepEqual(first("AAPL"), []);
  assert.deepEqual(first("애플"), []);
  assert.deepEqual(first("TSLA"), []);
  // 티커 일치가 이름 포함보다 앞선다.
  assert.equal(matchTickers(tickers, "s")[0].info.ticker, "SPY");
});

test("ticker list keeps only well-formed rows, never marks unknown states as analyzable, and requires the default", () => {
  const parsed = parseTickers({
    default: "SPY",
    tickers: [
      row("SPY"),
      row("QQQ", { status: "rebuilding", date_start: "2026-12-05", date_end: "2008-01-01", aliases: ["ok", 3, ""] }),
      { ticker: "<x>", name: "bad" },
      { ticker: "AAPL" },
      row("SPY"),
    ],
  });
  assert.deepEqual(parsed.tickers.map((t) => t.ticker), ["SPY", "QQQ"]);
  const q = parsed.tickers[1];
  assert.equal(q.status, "unavailable", "모르는 상태는 분석 가능으로 보이지 않는다");
  assert.equal(q.date_start, null, "뒤집힌 기간은 버린다");
  assert.deepEqual(q.aliases, ["ok"]);
  assert.deepEqual(q.harx_vol_index, { key: "vxn", label: "VXN" });
  assert.throws(() => parseTickers({ default: "SPY", tickers: [row("QQQ")] }));
  assert.throws(() => parseTickers({ default: "SPY", tickers: "SPY" }));
});

test("a list with a ticker still loading is recognised so the screen re-checks it shortly", () => {
  assert.equal(hasLoadingTicker(list()), false);
  assert.equal(hasLoadingTicker(parseTickers({ default: "SPY", tickers: [row("SPY"), row("QQQ", { status: "loading" })] })), true);
  assert.equal(hasLoadingTicker(null), false);
});

test("display copy comes from the server list where it exists and never invents support", () => {
  const { tickers } = list();
  const q = instrument("QQQ", tickers[1]);
  assert.equal(q.exchange, "NASDAQ");
  assert.equal(q.harxVol, "VXN");
  assert.equal(q.underlying, "나스닥 100");
  assert.equal(instrument("SPY").harxVol, "VIX");
  assert.equal(instrument("SPY").underlying, "S&P 500");
});

function analysis(ticker?: string) {
  return {
    ...(ticker === undefined ? {} : { ticker }),
    query: { date: "2026-11-02", requested: "2026-11-02", path: { spy_cum_return: Array.from({ length: 20 }, (_, i) => i * 0.001) } },
    method: "hybrid",
    method_desc: "test",
    cases: [{ date: "2022-05-05", similarity: 0.9, fwd_return_20d: 0.05, fwd_vol_20d: 0.2, fwd_max_drawdown_20d: -0.06, crash: true }],
    risk: {
      n_neighbors: 10, fwd_vol_20d: 0.2, fwd_vol_model: "HAR-X(VXN)", fwd_vol_20d_cases: 0.15, crash_prob: 0.25,
      crash_prob_base_rate: 0.2, fwd_return_20d_quantiles: { p10: -0.05, p50: 0, p90: 0.08 }, fwd_max_drawdown_20d_median: -0.04,
      harx_vol_index: { key: "vxn", label: "VXN", value: 27.5, obs_date: "2026-11-02" },
    },
    actual: null,
    disclaimer: "test",
  };
}

test("analysis keeps the ticker and the HAR-X volatility index; a future observation date is dropped, a bad ticker fails", () => {
  const a = parseAnalysis(analysis("QQQ"));
  assert.equal(a.ticker, "QQQ");
  assert.deepEqual(a.risk.harx_vol_index, { key: "vxn", label: "VXN", value: 27.5, obs_date: "2026-11-02" });
  assert.equal(parseAnalysis(analysis()).ticker, null, "이전 AI는 ticker를 보내지 않는다");
  const future = analysis("QQQ");
  future.risk.harx_vol_index.obs_date = "2026-11-03";
  assert.equal(parseAnalysis(future).risk.harx_vol_index, null);
  assert.throws(() => parseAnalysis(analysis("q q")));
});

test("search sends ticker only for non-default tickers and refuses an answer for another ticker", async () => {
  const original = globalThis.fetch;
  const urls: string[] = [];
  let body: unknown = analysis("QQQ");
  try {
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      urls.push(String(url));
      return new Response(JSON.stringify(body), { status: 200 });
    }) as typeof fetch;
    assert.equal((await search("2026-11-02", "hybrid", undefined, "QQQ")).ticker, "QQQ");
    assert.equal(urls[0], "/api/v1/analysis/search?date=2026-11-02&method=hybrid&cases=5&explain=true&ticker=QQQ");
    body = analysis("SPY");
    await assert.rejects(search("2026-11-02", "hybrid", undefined, "QQQ"), /형식/);
    body = analysis(); // 이전 AI(ticker 없음) = SPY
    assert.equal((await search("2026-11-02", "hybrid")).ticker, null);
    assert.equal(urls.at(-1), "/api/v1/analysis/search?date=2026-11-02&method=hybrid&cases=5&explain=true");
    await assert.rejects(search("2026-11-02", "hybrid", undefined, "QQQ"), /형식/, "ticker 없는 응답은 SPY 응답이다");
  } finally {
    globalThis.fetch = original;
  }
});

test("health is per ticker: default keeps the old address, and a status for another ticker is refused", () => {
  assert.equal(healthUrl(), "/api/v1/analysis/health");
  assert.equal(healthUrl("QQQ"), "/api/v1/analysis/health?ticker=QQQ");
  const h = (ticker?: string) => ({
    ...(ticker ? { ticker } : {}), status: "ok", date_start: "2008-03-28", date_end: "2026-12-04", data_date: "2026-12-04",
    stale: false, business_days_behind: 0,
  });
  assert.equal(parseHealthFor("QQQ")(h("QQQ")).date_end, "2026-12-04");
  assert.throws(() => parseHealthFor("QQQ")(h("SPY")));
  assert.throws(() => parseHealthFor("QQQ")(h()));
  assert.equal(parseHealthFor("SPY")(h()).ticker, null);
});

test("price request keys separate tickers for the same date, so candles never mix across tickers", () => {
  assert.equal(priceRequest("2026-11-02", 239).key, "SPY|2026-11-02|239");
  assert.equal(priceRequest("2026-11-02", 239, "QQQ").key, "QQQ|2026-11-02|239");
  assert.notEqual(caseRequest({ date: "2020-03-16", after: null }, "QQQ").key, caseRequest({ date: "2020-03-16", after: null }).key);
  const after = { dates: ["2026-03-03", "2026-03-04"], returns: [0.01, 0.02], observed: 2, horizon: 20 };
  assert.equal(queryAfterRequest(after, "QQQ")?.key, "QQQ|2026-03-04|2");
  // 백엔드 시세 설정에 없는 종목은 다시 시도할 오류가 아니라 미제공이다.
  assert.deepEqual(priceStatus({ state: "error", status: 422, code: UNSUPPORTED_SYMBOL, message: "" }, false, true), {
    kind: "unavailable",
    code: UNSUPPORTED_SYMBOL,
  });
});
