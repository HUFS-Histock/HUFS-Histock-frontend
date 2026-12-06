import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { alignSearchPaths } from "./support/alignPaths";

/**
 * Phase 5: 분석 요청 구조(health·methods 재사용, 중복 방지), 실패 시 날짜 표시, HAR-X 미제공 안내, Escape 처리.
 * AI 분석은 실행 중인 백엔드·AI의 실제 응답을 쓰고, 실패·지연·날짜 변경만 route로 흉내 낸다.
 * 시세 응답이 필요한 테스트는 합성 데이터(실제 시장 데이터 아님)를 쓴다.
 */
type Kind = "health" | "methods" | "search" | "prices";
function track(page: Page) {
  const counts: Record<Kind, number> = { health: 0, methods: 0, search: 0, prices: 0 };
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.endsWith("/analysis/health")) counts.health++;
    else if (path.endsWith("/analysis/methods")) counts.methods++;
    else if (path.endsWith("/analysis/search")) counts.search++;
    else if (path.endsWith("/prices")) counts.prices++;
  });
  return counts;
}
async function settle(page: Page) {
  await expect(page.getByRole("button", { name: /분석하기|분석 중/ })).toHaveText("분석하기");
  await page.waitForTimeout(400);
}
async function openAnalysis(page: Page) {
  await page.getByRole("button", { name: /보조지표/ }).first().click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
}
async function analyze(page: Page, date?: string, method?: string) {
  if (date) await page.getByLabel("분석 기준일", { exact: true }).fill(date);
  if (method) await page.getByLabel("분석 방식", { exact: true }).selectOption(method);
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
}
/** 합성 일봉(실제 아님): end로 끝나는 평일 일봉 count개. */
function syntheticCandles(end: string, count: number) {
  const candles = [];
  for (let t = Date.parse(end); candles.length < count; t -= 86400000) {
    const day = new Date(t).getUTCDay();
    if (day === 0 || day === 6) continue;
    const close = 400 + (t / 86400000) % 37;
    candles.unshift({ date: new Date(t).toISOString().slice(0, 10), open: close, high: close + 2, low: close - 2, close, volume: 1_000_000 });
  }
  return candles;
}
/** 합성 일봉 시세(실제 아님): 요청한 기준일까지 평일 일봉. 분석 응답의 상대 흐름(path)은 이 합성 시세와 맞춘다. */
async function routeSyntheticPrices(page: Page) {
  await alignSearchPaths(page, (end) => syntheticCandles(end, 20).map((c) => c.close), (d) => syntheticCandles(d, 1)[0].close);
  await page.route("**/api/v1/prices?**", (route) => {
    const p = new URL(route.request().url()).searchParams;
    const end = p.get("end")!, lookback = Number(p.get("lookback") ?? 0);
    const candles = syntheticCandles(end, lookback + 1);
    return route.fulfill({
      json: { symbol: "SPY", currency: "USD", interval: "1day", source: "synthetic-test", sourceName: "합성 테스트 시세(실제 아님)",
        adjustment: "split_dividend", adjustmentNote: "", dataDate: end, start: end, end, lookback,
        fetchedAt: "2026-11-30T03:00:00Z", stale: false, candles },
    });
  });
}

test("health and methods are fetched once; date, method and repeat analyses send only the search", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const counts = track(page);
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  // React StrictMode(개발 서버)에서도 최초 접속은 health·methods·search 각 1회.
  expect({ health: counts.health, methods: counts.methods, search: counts.search }).toEqual({ health: 1, methods: 1, search: 1 });
  await analyze(page, "2026-10-01");
  await settle(page);
  await analyze(page, undefined, "e7_cnn");
  await settle(page);
  await analyze(page);
  await settle(page);
  await expect(page.locator(".result-caption")).toContainText("CNN 패턴");
  expect({ health: counts.health, methods: counts.methods, search: counts.search }).toEqual({ health: 1, methods: 1, search: 4 });
  expect(errors).toEqual([]);
});

test("a retry after a failure refreshes AI health but keeps the session's methods", async ({ page }) => {
  const counts = track(page);
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  let fail = true;
  await page.route("**/api/v1/analysis/search?**", (route) =>
    fail ? route.fulfill({ status: 503, json: { code: "AI_UNAVAILABLE", message: "분석 서버가 준비되지 않았습니다." } }) : route.continue());
  await analyze(page, "2026-10-01");
  await expect(page.getByRole("alert")).toContainText("분석 서버가 준비되지 않았습니다");
  fail = false;
  await page.getByRole("button", { name: "다시 시도", exact: true }).click();
  await expect(page.locator(".result-caption")).toBeVisible();
  await settle(page);
  expect({ health: counts.health, methods: counts.methods, search: counts.search }).toEqual({ health: 2, methods: 1, search: 3 });
});

test("a result newer than the known AI data date makes the next analysis refresh health", async ({ page }) => {
  // AI 데이터 최신일 다음 날(날짜 고정 대신 실행 중인 AI 기준으로 계산)
  const health = await (await page.request.get("/api/v1/analysis/health")).json();
  const newer = new Date(Date.parse(health.date_end) + 86400000).toISOString().slice(0, 10);
  const counts = track(page);
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  await page.route("**/api/v1/analysis/search?**", async (route) => {
    const real = await (await route.fetch()).json();
    await route.fulfill({ json: { ...real, query: { ...real.query, date: newer } } }); // AI 데이터가 하루 갱신된 상황
  });
  await analyze(page);
  await settle(page);
  await page.unroute("**/api/v1/analysis/search?**");
  expect(counts.health).toBe(1);
  await analyze(page, "2026-10-01");
  await settle(page);
  expect(counts.health).toBe(2);
});

test("a failed analysis keeps the chart on the last successful date and says so; price status is unaffected", async ({ page, request }) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  await routeSyntheticPrices(page);
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  await expect(page.locator(".ohlc time")).toHaveText(health.date_end);
  let mode: "slow-fail" | "ok" = "slow-fail";
  await page.route("**/api/v1/analysis/search?**", async (route) => {
    if (mode === "ok") return route.fallback(); // 실제 응답(앞서 등록한 path 맞춤 처리를 거친다)
    await new Promise((r) => setTimeout(r, 1200));
    return route.fulfill({ status: 503, json: { code: "AI_UNAVAILABLE", message: "분석 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요." } });
  });
  await analyze(page, "2022-06-17");
  const note = page.getByTestId("chart-date-note");
  await expect(note).toHaveText("2022-06-17 분석 중 · 차트는 이전 기준일");
  await expect(page.getByRole("alert")).toContainText("분석 서버에 연결할 수 없습니다");
  await expect(note).toHaveText("2022-06-17 분석 실패 · 차트는 마지막으로 성공한 분석 기준일");
  await expect(note).toHaveAttribute("data-state", "error");
  await expect(page.locator(".ohlc time")).toHaveText(health.date_end);
  await expect(page.getByLabel("분석 기준일", { exact: true })).toHaveValue("2022-06-17");
  await expect(page.getByTestId("volatility")).toHaveCount(0); // 실패한 날짜에 이전 결과를 붙여 보여 주지 않는다
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "api");
  await expect(page.getByTestId("candle")).toHaveCount(20);
  await expect(page.getByTestId("price-notice")).toHaveCount(0);
  mode = "ok";
  await page.getByRole("button", { name: "다시 시도", exact: true }).click();
  await expect(page.locator(".ohlc time")).toHaveText("2022-06-17");
  await expect(note).toHaveCount(0);
  await expect(page.getByTestId("volatility")).toBeVisible();
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", "2022-06-17");
});

test("early dates without HAR-X history explain the missing volatility instead of a bare dash (real AI response)", async ({ page, request }) => {
  const live = await (await request.get("/api/v1/analysis/search?date=2009-03-02&method=hybrid&cases=5&explain=true")).json();
  expect(live.risk.fwd_vol_20d).toBeNull();
  expect(live.risk.crash_prob_harx).toBeNull();
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  await analyze(page, "2009-03-02");
  await settle(page);
  await expect(page.getByTestId("volatility")).toHaveText("미제공");
  await expect(page.getByTestId("volatility-missing")).toContainText("HAR-X 학습 이력(252거래일)이 부족해 HAR-X 추정이 없습니다");
  await expect(page.locator(".stat-caption")).toContainText(`${(live.risk.fwd_vol_20d_cases * 100).toFixed(1)}%`);
  await page.getByTestId("crash-basis").locator("summary").click();
  await expect(page.getByTestId("crash-cases-only")).toContainText("HAR-X 학습 이력(252거래일)이 부족해 HAR-X 추정이 없습니다");
  await expect(page.getByTestId("crash-harx")).toHaveText("미제공");
});

test("Escape closes only the indicator picker when it is open, then leaves the comparison", async ({ page }) => {
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("chart")).toHaveCount(2);
  await page.getByRole("button", { name: /보조지표/ }).first().click();
  await expect(page.locator("#indicator-picker")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#indicator-picker")).toHaveCount(0);
  await expect(page.getByTestId("chart")).toHaveCount(2);
  // 키보드 사용자가 위치를 잃지 않도록 포커스는 선택창을 연 버튼으로 돌아온다.
  await expect(page.getByRole("button", { name: /보조지표/ }).first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("chart")).toHaveCount(1);
});

test("rate limit and busy responses show the server guidance and block retries until Retry-After passes; analysis and prices fail independently", async ({ page }) => {
  // Phase 6 백엔드의 429 RATE_LIMITED·503 ANALYSIS_BUSY 형식(합성 응답). 자동 재시도는 없고, 대기 시간 동안 버튼만 막는다.
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  let mode: "limited" | "busy" | "ok" = "limited";
  let searches = 0;
  await page.route("**/api/v1/analysis/search?**", (route) => {
    searches++;
    if (mode === "ok") return route.continue();
    return route.fulfill({
      status: mode === "limited" ? 429 : 503,
      headers: { "Retry-After": mode === "limited" ? "2" : "1" },
      json: mode === "limited"
        ? { code: "RATE_LIMITED", message: "요청이 많습니다. 2초 후 다시 시도해 주세요.", path: "/api/v1/analysis/search", timestamp: "2026-11-30T06:00:00Z" }
        : { code: "ANALYSIS_BUSY", message: "지금 분석 요청이 많습니다. 1초 후 다시 시도해 주세요.", path: "/api/v1/analysis/search", timestamp: "2026-11-30T06:00:00Z" },
    });
  });
  await page.route("**/api/v1/prices?**", (route) => route.fulfill({
    status: 429, headers: { "Retry-After": "30" },
    json: { code: "RATE_LIMITED", message: "요청이 많습니다. 30초 후 다시 시도해 주세요.", path: "/api/v1/prices", timestamp: "2026-11-30T06:00:00Z" },
  }));
  await analyze(page, "2026-10-01");
  await expect(page.getByRole("alert")).toContainText("요청이 많습니다. 2초 후 다시 시도해 주세요.");
  const waiting = page.getByRole("button", { name: /^다시 시도 \(\d초 후\)$/ });
  await expect(waiting).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: "분석하기", exact: true })).toBeDisabled();
  await expect(page.getByTestId("price-source")).not.toHaveAttribute("data-status", "error"); // 분석 실패가 시세 상태를 바꾸지 않는다
  await waiting.click({ force: true }); // 대기 중 클릭은 요청을 보내지 않는다
  expect(searches).toBe(1);
  const retry = page.getByRole("button", { name: "다시 시도", exact: true });
  await expect(retry).not.toHaveAttribute("aria-disabled", "true", { timeout: 4000 });
  await expect(page.getByRole("button", { name: "분석하기", exact: true })).toBeEnabled();
  mode = "busy";
  await retry.click();
  await expect(page.getByRole("alert")).toContainText("1초 후 다시 시도해 주세요");
  await expect(page.getByRole("button", { name: "다시 시도", exact: true })).not.toHaveAttribute("aria-disabled", "true", { timeout: 3000 });
  mode = "ok";
  await page.getByRole("button", { name: "다시 시도", exact: true }).click();
  await expect(page.getByTestId("volatility")).toBeVisible(); // 시세가 제한돼도 분석은 정상
  expect(searches).toBe(3);
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "error");
  await expect(page.getByTestId("price-notice")).toContainText("요청이 많습니다. 30초 후 다시 시도해 주세요.");
  await expect(page.getByRole("button", { name: /^시세 다시 불러오기 \(\d+초 후\)$/ })).toHaveAttribute("aria-disabled", "true");
});

test("date input announces the available range and the latest analysable date", async ({ page, request }) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  const input = page.getByLabel("분석 기준일", { exact: true });
  await expect(input).toHaveAttribute("min", health.date_start);
  await expect(input).toHaveAttribute("max", health.date_end);
  await expect(input).toHaveAccessibleDescription(new RegExp(`분석 가능 ${health.date_start} ~ ${health.date_end}\\(최신\\)`));
});

test("leaving /service and coming back keeps the last analysis without re-sending health, methods or search; a reload starts over", async ({ page }) => {
  // Phase 9: 라우팅 도입 후 분석 화면이 다시 마운트돼도, 페이지를 연 동안은 단일 화면이던 때처럼 마지막 분석과 서버 정보를 유지한다.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const counts = track(page);
  const analysisCounts = () => ({ health: counts.health, methods: counts.methods, search: counts.search });
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  await analyze(page, "2020-03-16");
  await settle(page);
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  const before = analysisCounts();
  expect(before).toEqual({ health: 1, methods: 1, search: 2 });

  // 결과 안의 '분석 방법 보기' → 분석 방법 화면(본문 id는 하나) → 브라우저 뒤로 가기
  await page.locator(".result-caption").getByRole("link", { name: "분석 방법 보기" }).click();
  await expect(page).toHaveURL("/method");
  await expect(page.locator("#main")).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL("/service");
  await openAnalysis(page);
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  await expect(page.getByLabel("분석 기준일", { exact: true })).toHaveValue("2020-03-16");
  expect(analysisCounts()).toEqual(before);

  // 머리글의 HISTOCK 로고와 주 메뉴 '홈'은 새로고침 없이 홈으로 간다. 홈은 같은 서버 정보 캐시를 쓰고, 메뉴 '시장 분석'으로 다시 들어와도 같다.
  const menu = page.getByRole("navigation", { name: "주 메뉴" });
  for (const home of [page.locator(".site-header").getByRole("link", { name: /^HISTOCK$/ }), menu.getByRole("link", { name: "홈", exact: true })]) {
    await home.click();
    await expect(page).toHaveURL("/");
    await expect(page.getByTestId("home-data-date")).toContainText("까지 분석 가능");
    await menu.getByRole("link", { name: "시장 분석", exact: true }).click();
    await expect(page).toHaveURL("/service");
    await openAnalysis(page);
    await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  }
  expect(analysisCounts()).toEqual(before);

  // 없는 주소는 빈 화면 대신 홈으로 간다(새 페이지 로드라 홈이 서버 정보를 한 번 받는다).
  await page.goto("/no-such-page");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /SPY 20거래일 흐름/ })).toBeVisible();
  await expect(page.getByTestId("home-data-date")).toContainText("까지 분석 가능");

  // 새로고침(새 페이지 로드)하면 처음부터 다시 받는다.
  const reloaded = analysisCounts();
  await page.goto("/service");
  await openAnalysis(page);
  await settle(page);
  expect(analysisCounts()).toEqual({ health: reloaded.health + 1, methods: reloaded.methods + 1, search: reloaded.search + 1 });
  expect(errors).toEqual([]);
});
