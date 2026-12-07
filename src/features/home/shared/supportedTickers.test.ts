import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTickers } from "../../../lib/api.ts";
import { searchExample } from "../../../lib/tickers.ts";
import type { TickerList } from "../../../lib/tickers.ts";
import { harxGroups, listNote, tickerHref, tickerNames, tickerRows } from "./supportedTickers.ts";

// 홈·이용 가이드·분석 방법·종목 정보의 지원 종목은 서버 목록만 따른다(활성 종목을 줄인 구성 포함). 테스트 전용 합성 목록.

const NAMES: Record<string, [string, string[], string]> = {
  SPY: ["S&P 500 추종 ETF", ["S&P 500", "에스앤피 500"], "vix"],
  QQQ: ["나스닥 100 추종 ETF", ["Nasdaq-100", "나스닥 100"], "vxn"],
  NVDA: ["엔비디아", ["NVIDIA", "엔비디아"], "vxn"],
};
const list = (...tickers: string[]): TickerList =>
  parseTickers({
    default: "SPY",
    tickers: tickers.map((ticker) => ({
      ticker,
      name: ticker,
      name_ko: NAMES[ticker][0],
      exchange: ticker === "SPY" ? "NYSE Arca" : "NASDAQ",
      currency: "USD",
      aliases: NAMES[ticker][1],
      cnn_vol_index: { key: "vix", label: "VIX" },
      harx_vol_index: { key: NAMES[ticker][2], label: NAMES[ticker][2].toUpperCase() },
      status: "ready",
      date_start: "2008-03-28",
      date_end: "2026-12-04",
      data_quality: "ok",
      methods: ["hybrid", "e7_cnn", "summary"],
      default_method: "hybrid",
    })),
  });

test("rows follow exactly the server list for each enabled set: SPY / SPY,QQQ / SPY,QQQ,NVDA", () => {
  for (const enabled of [["SPY"], ["SPY", "QQQ"], ["SPY", "QQQ", "NVDA"]]) {
    const rows = tickerRows(list(...enabled));
    assert.deepEqual(
      rows.map((r) => r.ticker),
      enabled,
    );
    assert.equal(tickerNames(list(...enabled)), enabled.join(" · "));
    assert.ok(rows.every((r) => r.info !== null && r.cnn === "VIX"));
  }
  assert.equal(harxGroups(tickerRows(list("SPY"))), "SPY VIX");
  assert.equal(harxGroups(tickerRows(list("SPY", "QQQ"))), "SPY VIX, QQQ VXN");
  assert.equal(harxGroups(tickerRows(list("SPY", "QQQ", "NVDA"))), "SPY VIX, QQQ·NVDA VXN");
});

test("before the list arrives or when it fails only the default ticker is shown, never a guessed list", () => {
  assert.deepEqual(
    tickerRows(null).map((r) => r.ticker),
    ["SPY"],
  );
  assert.equal(tickerRows(null)[0].info, null);
  assert.equal(listNote("loading", null), "지원 종목을 확인하는 중입니다.");
  assert.match(listNote("error", null) ?? "", /기본 종목만/);
  assert.equal(listNote("ok", list("SPY")), null);
});

test("links and search examples use only enabled tickers", () => {
  assert.equal(tickerHref("SPY"), "/service");
  assert.equal(tickerHref("NVDA"), "/service?ticker=NVDA");
  assert.equal(searchExample(list("SPY", "QQQ", "NVDA")), "QQQ, 나스닥 100");
  assert.equal(searchExample(list("SPY", "NVDA")), "NVDA, 엔비디아");
  assert.equal(searchExample(list("SPY")), "SPY, 에스앤피 500");
  assert.equal(searchExample(null), "SPY");
});
