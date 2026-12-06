import { test, expect } from "./support/test";
import type { Page, Route } from "@playwright/test";
import { alignSearchPaths, weekdaysAfter } from "./support/alignPaths";
import { saveShot } from "./support/artifacts";

/**
 * 시세 API(`/api/v1/prices`) 연동 E2E.
 * 시세 응답은 모두 이 파일이 만드는 합성 데이터이며 실제 시장 데이터가 아니다(제공자 이름에 그렇게 표시한다).
 * AI 분석은 실행 중인 백엔드·AI 서버의 실제 응답을 쓴다. 단 routePrices를 쓰는 테스트는 분석 응답의 상대 흐름(path)만
 * 합성 시세와 맞춘다(alignSearchPaths) — 화면은 시세와 분석 데이터의 수익률이 다르면 일봉을 숨기기 때문이다.
 */
const SYNTHETIC = "합성 테스트 시세(실제 아님)";
const DAY = 86400000;
/**
 * 합성 제공자의 마지막 거래일: 실행 중인 AI 데이터 최신일(health.date_end)보다 늦게 두어 두 날짜를 구분하는지 본다.
 * AI 데이터가 갱신돼도 같은 관계가 유지되도록 테스트마다 health에서 계산한다(날짜 고정 제거).
 */
let PRICE_DATA_DATE = "";
test.beforeEach(async ({ request }) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  PRICE_DATA_DATE = new Date(Date.parse(health.date_end) + 25 * DAY).toISOString().slice(0, 10);
});

type Candle = { date: string; open: number; high: number; low: number; close: number; volume: number };

function syntheticCandle(date: string): Candle {
  const t = (Date.parse(date) - Date.parse("2005-01-03")) / DAY;
  const close = Math.round((300 + 60 * Math.sin(t / 45) + t * 0.02) * 100) / 100;
  const open = Math.round(close * (t % 2 ? 0.996 : 1.004) * 100) / 100;
  return {
    date,
    open,
    high: Math.round(Math.max(open, close) * 1.005 * 100) / 100,
    low: Math.round(Math.min(open, close) * 0.995 * 100) / 100,
    close,
    volume: 50_000_000 + (t % 97) * 100_000,
  };
}
/** end로 끝나는 평일 일봉(lookback개 선행 포함). 합성 데이터라 휴장일은 고려하지 않는다. */
function syntheticCandles(end: string, lookback: number): Candle[] {
  const dates: string[] = [];
  for (let t = Date.parse(end); dates.length < lookback + 1; t -= DAY) {
    const day = new Date(t).getUTCDay();
    if (day !== 0 && day !== 6) dates.unshift(new Date(t).toISOString().slice(0, 10));
  }
  return dates.map(syntheticCandle);
}
function syntheticSeries(end: string, lookback: number, extra: Record<string, unknown> = {}) {
  const candles = syntheticCandles(end, lookback);
  return {
    symbol: "SPY", currency: "USD", interval: "1day", source: "synthetic-test", sourceName: SYNTHETIC,
    adjustment: "split_dividend", adjustmentNote: "E2E 합성 데이터", dataDate: PRICE_DATA_DATE, start: end, end,
    lookback, fetchedAt: "2026-11-30T03:00:00Z", stale: false, candles, ...extra,
  };
}

type Reply = { status: number; json: unknown } | "abort" | null;
type Options = {
  /** (end, lookback)별 응답 지연(ms). */
  delay?: (end: string, lookback: number) => number;
  /** null이면 합성 성공 응답. */
  reply?: (end: string, lookback: number) => Reply;
  extra?: Record<string, unknown>;
  /** false면 분석 응답의 path를 합성 시세와 맞추지 않는다(불일치 처리 검증용). */
  align?: boolean;
};
/** endDate로 끝나는 합성 종가 20개(분석 응답의 path를 맞출 때 쓴다). */
const syntheticCloses = (end: string) => syntheticCandles(end, 19).map((c) => c.close);
async function routePrices(page: Page, options: Options = {}) {
  if (options.align !== false) await alignSearchPaths(page, syntheticCloses, (d) => syntheticCandle(d).close);
  const calls: { end: string; lookback: number }[] = [];
  const handler = async (route: Route) => {
    const params = new URL(route.request().url()).searchParams;
    const end = params.get("end")!, lookback = Number(params.get("lookback") ?? 0);
    expect(params.get("start")).toBe(end);
    calls.push({ end, lookback });
    const wait = options.delay?.(end, lookback) ?? 0;
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    const reply = options.reply?.(end, lookback) ?? null;
    try {
      if (reply === "abort") await route.abort("connectionrefused");
      else if (reply) await route.fulfill({ status: reply.status, json: reply.json });
      else await route.fulfill({ json: syntheticSeries(end, lookback, options.extra) });
    } catch {
      // 페이지가 이미 취소한 요청(기준일 변경)에는 응답할 수 없다.
    }
  };
  await page.route("**/api/v1/prices?**", handler);
  return { calls, unroute: () => page.unroute("**/api/v1/prices?**", handler) };
}
async function openAnalysis(page: Page) {
  await page.getByRole("button", { name: /보조지표/, exact: false }).first().click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
}
function collectErrors(page: Page, consoleToo: boolean) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (consoleToo) page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}
/**
 * 앱과 같은 규칙: 현재 기준일 블록(240개) 안에 사례 기준일까지 21개 일봉이 있으면(이후 구간도 그 블록 안) 따로 요청하지 않는다.
 * 요청할 때는 이후 20거래일까지 한 번에: end = 합성 달력의 D+20, lookback = 40(사례 응답에 path_after가 있을 때).
 */
type CaseLike = { date: string; explain?: { path_after?: { observed: number } } };
function caseRequests(dateEnd: string, cases: CaseLike[]): { date: string; end: string; lookback: number }[] {
  const main = syntheticCandles(dateEnd, 239).map((c) => c.date);
  return cases
    .filter((c) => main.indexOf(c.date) < 20)
    .map((c) => {
      const n = c.explain?.path_after?.observed ?? 0;
      return n ? { date: c.date, end: weekdaysAfter(c.date, n)[n - 1], lookback: 20 + n } : { date: c.date, end: c.date, lookback: 20 };
    });
}
const noPageOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const money = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

test("price API drives the current chart: 239 lead days for MA120, provider labels, analysis date vs price date", async ({ page, request }) => {
  const errors = collectErrors(page, true);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const latest = await (await request.get(`/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`)).json();
  const prices = await routePrices(page);
  await page.goto("/service");
  await expect(page.getByTestId("candle")).toHaveCount(120);
  const source = page.getByTestId("price-source");
  await expect(source).toHaveAttribute("data-status", "api");
  await expect(source).toHaveText(`${SYNTHETIC} · 분할·배당 수정주가 · 실시간 아님`);
  await expect(page.getByTestId("footer-sources")).toContainText(`가격·거래량: ${SYNTHETIC}(분할·배당 수정주가, 시세 최신 ${PRICE_DATA_DATE})`);
  // 시세 20거래일 수익률이 분석 데이터(path)와 맞는다는 대조 결과를 남긴다.
  await expect(source).toHaveAttribute("data-consistency", "ok");
  await expect(source).toHaveAttribute("title", /분석 데이터와 20거래일 수익률 대조: \d+개 구간 일치/);
  // 시세 제공자에 더 늦은 날짜가 있어도 분석 기준일까지만 그린다.
  await expect(page.locator(".ohlc time")).toHaveText(health.date_end);
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", health.date_end);
  const last = syntheticCandle(health.date_end);
  const previous = syntheticCandles(health.date_end, 1)[0];
  await expect(page.locator(".stock-price")).toContainText(money(last.close));
  await expect(page.locator(".sidebar")).toContainText(`${health.date_end} 외부 시세 종가 기준`);
  await expect(page.locator(".sidebar")).toContainText(money(previous.close));
  await expect(page.getByTestId("price-notice")).toHaveCount(0);
  // 120거래일 보기의 첫 캔들까지 120일 이동평균이 이어진다(선행 239거래일).
  const ma120 = await page.locator('[data-zoom-plot="price"] path[stroke="#ac6eef"]').getAttribute("d");
  expect(ma120!.match(/[ML]/g)!.length).toBe(120);
  expect(ma120!.match(/M/g)!.length).toBe(1);
  // 요청: 현재 기준일 1회(start=end=기준일, lookback=239) + 현재 창에 없는 Top 5 사례만 1회씩(입력 20거래일 + 이후 20거래일).
  await expect.poll(() => prices.calls.length).toBeGreaterThanOrEqual(1);
  const expectedCases = caseRequests(health.date_end, latest.cases);
  await expect.poll(() => prices.calls.length).toBe(1 + expectedCases.length);
  expect(prices.calls[0]).toEqual({ end: health.date_end, lookback: 239 });
  const key = (c: { end: string; lookback: number }) => `${c.end}|${c.lookback}`;
  expect(prices.calls.slice(1).map(key).sort()).toEqual(expectedCases.map(key).sort());
  // 기간 전환·분석 패널 열기는 시세를 다시 받지 않는다.
  for (const n of [20, 60, 120]) {
    await page.getByRole("button", { name: `${n}거래일`, exact: true }).click();
    await expect(page.getByTestId("candle")).toHaveCount(n);
  }
  await openAnalysis(page);
  await expect(page.getByTestId("volatility")).toBeVisible();
  expect(prices.calls.length).toBe(1 + expectedCases.length);
  expect(errors).toEqual([]);
});

test("Top 5 windows come from the price API once per case; a failed case keeps the analysis and falls back to its flow", async ({ page, request }) => {
  const errors = collectErrors(page, false);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const latest = await (await request.get(`/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`)).json();
  const fetched = caseRequests(health.date_end, latest.cases);
  const failing = fetched[0].date;
  const prices = await routePrices(page, {
    reply: (end, lookback) => end === fetched[0].end && lookback === fetched[0].lookback
      ? { status: 502, json: { code: "PRICE_PROVIDER_ERROR", message: "시세 제공자에서 오류가 발생했습니다." } }
      : null,
  });
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.locator(".case-strip button")).toHaveCount(latest.cases.length);
  await expect.poll(() => prices.calls.length).toBe(1 + fetched.length);
  for (let i = 0; i < latest.cases.length; i++) {
    const c = latest.cases[i];
    const button = page.getByRole("button", { name: `${i + 1}위 ${c.date} 과거 차트 비교` });
    await button.hover();
    await expect(page.getByTestId("comparison-line")).toHaveCount(1);
    await expect(page.locator(".chart-readout").first()).toContainText("시작 종가 = 100");
    await button.press("Enter");
    await expect(page.getByTestId("chart")).toHaveCount(2);
    const [past, current] = [page.locator(".split section").nth(0), page.locator(".split section").nth(1)];
    await expect(current.getByTestId("volume-bar")).toHaveCount(20);
    if (c.date === failing) {
      await expect(past.getByTestId("candle")).toHaveCount(0);
      await expect(past.getByTestId("volume-unavailable")).toContainText("이 구간의 가격·거래량을 받지 못했어요");
      await expect(past.getByTestId("price-line")).toHaveCount(1);
    } else {
      await expect(past.getByTestId("volume-bar")).toHaveCount(20);
      await expect(past.getByTestId("quote-readout")).toHaveAttribute("data-date", c.date);
    }
    // E06 근거는 시세 실패와 무관하게 유지된다.
    await expect(page.getByTestId("selected-scores")).toBeVisible();
    await expect(page.locator(".selected-outcome")).toContainText("선택한 과거 사례의 이후 20거래일");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("chart")).toHaveCount(1);
  }
  // 같은 구간은 한 번만 요청한다(호버·선택을 반복해도 추가 요청 없음).
  const keys = prices.calls.map((c) => `${c.end}|${c.lookback}`);
  expect(new Set(keys).size).toBe(keys.length);
  expect(prices.calls.length).toBe(1 + fetched.length);
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "api");
  expect(errors).toEqual([]);
});

test("local snapshot is only a development fallback for an unconfigured price API; a disabled provider never falls back", async ({ page }) => {
  const errors = collectErrors(page, false);
  const notConfigured = await routePrices(page, {
    reply: () => ({ status: 503, json: { code: "PRICE_PROVIDER_NOT_CONFIGURED", message: "시세 제공자가 설정되지 않았습니다(PRICE_PROVIDER)." } }),
  });
  await page.goto("/service");
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "snapshot");
  await expect(page.getByTestId("price-source")).toHaveText("로컬 저장본(개발용) · 실시간 아님");
  await expect(page.getByTestId("price-notice")).toContainText("시세 API가 설정되지 않아 개발용 로컬 저장본");
  await expect(page.getByTestId("candle")).toHaveCount(120);
  await expect(page.getByTestId("footer-sources")).toContainText("가격·거래량: 로컬 저장본(개발용)");
  await page.waitForTimeout(500);
  expect(notConfigured.calls.length).toBe(1); // 시세 API가 꺼져 있으면 사례 구간은 요청하지 않는다
  await notConfigured.unroute();

  const disabled = await routePrices(page, {
    reply: () => ({ status: 503, json: { code: "PRICE_PROVIDER_DISABLED", message: "현재 시세 제공자 라이선스는 내부 사용 전용입니다." } }),
  });
  await page.reload();
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "unavailable");
  await expect(page.getByTestId("price-source")).toHaveText("시세 데이터 미제공");
  await expect(page.getByTestId("candle")).toHaveCount(0);
  await expect(page.getByTestId("volume-bar")).toHaveCount(0);
  await expect(page.getByTestId("price-line")).toHaveCount(1);
  await expect(page.getByTestId("volume-unavailable")).toContainText("이용 조건상 이 환경에서는 가격·거래량을 표시하지 않아요");
  await expect(page.getByTestId("footer-sources")).toContainText("가격·거래량: 미제공");
  await expect(page.locator(".stock-change")).toHaveText("가격 데이터 미제공");
  await openAnalysis(page);
  await expect(page.getByTestId("volatility")).toBeVisible();
  await expect(page.getByTestId("market-vix")).toBeVisible();
  await page.locator(".case-strip button").first().hover();
  await expect(page.getByTestId("comparison-line")).toHaveCount(1);
  await expect(page.getByTestId("candle")).toHaveCount(0);
  expect(disabled.calls.length).toBe(1);
  expect(errors).toEqual([]);
});

test("price failures, connection loss and malformed data show a retry without touching AI analysis", async ({ page }) => {
  const errors = collectErrors(page, false);
  let mode: "timeout" | "network" | "malformed" | "ok" = "timeout";
  await routePrices(page, {
    reply: (end, lookback) => {
      if (mode === "timeout") return { status: 504, json: { code: "PRICE_PROVIDER_TIMEOUT", message: "시세 제공자 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요." } };
      if (mode === "network") return "abort";
      if (mode === "malformed") return { status: 200, json: syntheticSeries(end, lookback, { candles: syntheticCandles(end, lookback).reverse() }) };
      return null;
    },
  });
  await page.goto("/service");
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "error");
  await expect(page.getByTestId("price-source")).toHaveText("시세 조회 실패");
  await expect(page.getByTestId("price-notice")).toContainText("시세 제공자 응답 시간이 초과되었습니다");
  await expect(page.getByTestId("candle")).toHaveCount(0);
  await expect(page.getByTestId("price-line")).toHaveCount(1);
  await openAnalysis(page);
  await expect(page.getByTestId("volatility")).toBeVisible();
  await expect(page.locator("footer")).toContainText("분석: API");
  await expect(page.locator("footer")).toContainText("가격·거래량: 조회 실패");

  mode = "network";
  await page.getByRole("button", { name: "시세 다시 불러오기" }).click();
  await expect(page.getByTestId("price-notice")).toContainText("서버에 연결할 수 없습니다");
  mode = "malformed";
  await page.getByRole("button", { name: "시세 다시 불러오기" }).click();
  await expect(page.getByTestId("price-notice")).toContainText("응답 형식이 올바르지 않습니다");
  await expect(page.getByTestId("candle")).toHaveCount(0);
  mode = "ok";
  await page.getByRole("button", { name: "시세 다시 불러오기" }).click();
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "api");
  await expect(page.getByTestId("candle")).toHaveCount(20);
  await expect(page.getByTestId("price-notice")).toHaveCount(0);
  await expect(page.getByTestId("volatility")).toBeVisible();
  expect(errors).toEqual([]);
});

test("stale backend cache is labeled with the time it was received", async ({ page }) => {
  const errors = collectErrors(page, true);
  await routePrices(page, { extra: { stale: true, fetchedAt: "2026-11-29T21:30:00Z" } });
  await page.goto("/service");
  await expect(page.getByTestId("candle")).toHaveCount(120);
  await expect(page.getByTestId("price-source")).toHaveText(`${SYNTHETIC} · 분할·배당 수정주가 · 실시간 아님 · 이전 수신본`);
  await expect(page.getByTestId("price-notice")).toContainText("시세 제공자에서 새 데이터를 받지 못해");
  const received = await page.evaluate(() => {
    const d = new Date("2026-11-29T21:30:00Z"), pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  await expect(page.getByTestId("price-notice")).toContainText(`${received}에 받은 데이터`);
  await expect(page.getByTestId("footer-sources")).toContainText("이전 수신본");
  expect(errors).toEqual([]);
});

test("rapid date changes never mix a late price response into a newer analysis; historical dates get real windows", async ({ page, request }) => {
  const errors = collectErrors(page, false);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const prices = await routePrices(page, {
    delay: (end, lookback) => (end === health.date_end && lookback === 239 ? 2500 : 0),
  });
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByRole("button", { name: "분석하기", exact: true })).toBeEnabled();
  await page.getByLabel("분석 기준일", { exact: true }).fill("2026-10-01");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".ohlc time")).toHaveText("2026-10-01");
  await expect(page.getByTestId("candle")).toHaveCount(20);
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", "2026-10-01");
  await expect(page.locator(".stock-price")).toContainText(money(syntheticCandle("2026-10-01").close));
  await page.waitForTimeout(3000); // 늦게 오는 이전 기준일 응답이 화면을 바꾸지 않는지
  await expect(page.locator(".ohlc time")).toHaveText("2026-10-01");
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", "2026-10-01");
  await expect(page.locator(".stock-price")).toContainText(money(syntheticCandle("2026-10-01").close));
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "api");

  // 휴장일 입력 → 직전 거래일 기준. 시세 API에서 그 날짜까지의 일봉을 받아 그린다(이후 날짜는 요청하지 않음).
  await page.getByLabel("분석 기준일", { exact: true }).fill("2022-06-18");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.getByText(/직전 거래일 2022-06-17 기준/)).toBeVisible();
  await expect(page.getByTestId("candle")).toHaveCount(20);
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", "2022-06-17");
  expect(prices.calls.some((c) => c.end === "2022-06-17" && c.lookback === 239)).toBe(true);
  expect(prices.calls.every((c) => c.end <= health.date_end)).toBe(true);
  expect(errors).toEqual([]);
});

test("prices that disagree with the analysis data are never drawn as its evidence; the analysis keeps working", async ({ page }) => {
  const errors = collectErrors(page, true);
  // 합성 시세를 실제 분석 응답과 맞추지 않는다 → 20거래일 수익률이 달라 일봉을 숨겨야 한다.
  await routePrices(page, { align: false });
  await page.goto("/service");
  const source = page.getByTestId("price-source");
  await expect(source).toHaveAttribute("data-status", "api");
  await expect(source).toHaveAttribute("data-consistency", "mismatch");
  await expect(source).toHaveAttribute("title", /불일치\(최대 차이 \d+\.\d{2}%p\)/);
  await expect(page.getByTestId("candle")).toHaveCount(0);
  await expect(page.getByTestId("volume-bar")).toHaveCount(0);
  await expect(page.getByTestId("price-line")).toHaveCount(1);
  await expect(page.getByTestId("volume-unavailable")).toContainText("시세 제공자 데이터가 분석 데이터와 달라");
  await expect(page.getByTestId("price-notice")).toContainText("20거래일 수익률이 분석 데이터와 달라");
  await expect(page.locator(".stock-change")).toHaveText("가격 데이터 미제공");
  await openAnalysis(page);
  await expect(page.getByTestId("volatility")).toBeVisible();
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("chart")).toHaveCount(2);
  const past = page.locator(".split section").nth(0);
  await expect(past.getByTestId("candle")).toHaveCount(0);
  await expect(past.getByTestId("price-line")).toHaveCount(1);
  await expect(past.getByTestId("volume-unavailable")).toContainText("분석 데이터와 달라");
  await expect(page.getByTestId("selected-scores")).toBeVisible();
  expect(errors).toEqual([]);
});

test("newer prices than the latest analysis show both dates, including a held AI update; historical analyses do not", async ({ page, request }) => {
  const errors = collectErrors(page, true);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const end = health.date_end as string;
  const later = new Date(Date.parse(end) + 3 * DAY).toISOString().slice(0, 10);
  await page.route("**/api/v1/analysis/health", async (route) => {
    const h = await (await route.fetch()).json();
    return route.fulfill({
      json: {
        ...h,
        data_quality: {
          status: "held", active_data_date: end, update_result: "held", candidate_data_date: later,
          last_attempt_at: `${later}T23:31:05`, last_success_at: `${end}T23:31:02`,
          reasons: [{ code: "STALE_INPUTS", message: "합성 사유: 허용 지연 초과" }], stale_inputs: [], series: [], cpi: null,
        },
      },
    });
  });
  await routePrices(page, { extra: { dataDate: later } });
  await page.goto("/service");
  await expect(page.getByTestId("candle")).toHaveCount(120);
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", end);
  const note = page.getByTestId("price-date-note");
  await expect(note).toContainText(`시세는 ${later}까지 받았지만 AI 분석 데이터가 ${end}까지라 차트는 분석 기준일(${end})까지 표시해요.`);
  await expect(note).toContainText(`갱신을 보류하고 마지막 정상 데이터(${end})`);
  await expect(page.getByTestId("footer-sources")).toContainText(`시세 최신 ${later}`);
  // 과거 날짜 분석에서는 시세 최신일과 다른 것이 당연하므로 안내하지 않는다.
  await openAnalysis(page);
  await page.getByLabel("분석 기준일", { exact: true }).fill("2022-06-17");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".ohlc time")).toHaveText("2022-06-17");
  await expect(note).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("responsive 1600/1280/768/390 with external prices: labels stay readable and the page never overflows", async ({ page }) => {
  const errors = collectErrors(page, true);
  await routePrices(page);
  for (const width of [1600, 1280, 768, 390]) {
    await page.setViewportSize({ width, height: width < 800 ? 900 : 1000 });
    await page.goto("/service");
    await expect(page.getByTestId("candle")).toHaveCount(120);
    const badge = await page.getByTestId("price-source").boundingBox();
    expect(badge!.x).toBeGreaterThanOrEqual(0);
    expect(badge!.x + badge!.width).toBeLessThanOrEqual(width);
    await expect(page.getByTestId("footer-sources")).toBeVisible();
    expect(await noPageOverflow(page), `chart ${width}px`).toBe(true);
    await saveShot(page, { path: `test-results/p4-chart-${width}.png`, fullPage: true });
    await openAnalysis(page);
    await expect(page.locator(".case-strip button").first()).toBeVisible();
    await page.locator(".case-strip button").first().click();
    await expect(page.getByTestId("chart")).toHaveCount(2);
    await expect(page.locator(".split section").nth(0).getByTestId("volume-bar")).toHaveCount(20);
    expect(await noPageOverflow(page), `split ${width}px`).toBe(true);
    await saveShot(page, { path: `test-results/p4-split-${width}.png`, fullPage: true });
  }
  expect(errors).toEqual([]);
});

test("live backend price endpoint (no mocking): the UI status matches whatever the running backend returns", async ({ page, request }) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const live = await request.get(`/api/v1/prices?symbol=SPY&start=${health.date_end}&end=${health.date_end}&lookback=239`);
  const body = await live.json();
  await page.goto("/service");
  const source = page.getByTestId("price-source");
  if (live.ok()) {
    // 실제 제공자가 켜진 경우: 응답의 제공자 이름·최신일을 그대로 표시하고 분석 기준일까지만 그린다.
    await expect(source).toHaveAttribute("data-status", "api");
    await expect(source).toContainText(body.sourceName);
    await expect(page.getByTestId("candle")).toHaveCount(120);
    await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", health.date_end);
    await expect(page.getByTestId("footer-sources")).toContainText(`시세 최신 ${body.dataDate}`);
  } else if (body.code === "PRICE_PROVIDER_NOT_CONFIGURED") {
    await expect(source).toHaveAttribute("data-status", "snapshot");
  } else {
    await expect(source).toHaveAttribute("data-status", body.code === "PRICE_PROVIDER_DISABLED" ? "unavailable" : "error");
  }
});
