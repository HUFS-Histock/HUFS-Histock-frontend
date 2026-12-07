import { test, expect } from "@playwright/test";
import type { APIRequestContext, Page, Route } from "@playwright/test";

/**
 * 다중 종목(SPY·QQQ·NVDA): 종목 검색창, 종목별 분석 화면, URL·종목 전환, 이전 응답 혼용 방지, 종목별 시세 요청.
 * 실제 백엔드·AI(공통 CNN, 종목별 데이터)를 쓴다. 기대값은 같은 실행 중 API 응답에서 읽는다(날짜를 하드코딩하지 않음).
 * 시세는 실행 중인 백엔드 설정을 그대로 쓴다(Oracle과 같은 미제공이면 차트는 AI 누적 수익률).
 */

type Listing = { default: string; tickers: { ticker: string; status: string; date_start: string; date_end: string; exchange: string }[] };
type Health = { date_start: string; date_end: string };

/** 테스트가 기대값을 읽는 API 호출. 실패(예: 429)면 그 상태로 바로 알린다(엉뚱한 화면 단언 실패로 보이지 않게). */
async function apiJson(request: APIRequestContext, url: string) {
  const res = await request.get(url);
  expect(res.status(), `${url} → ${res.status()}`).toBe(200);
  return res.json();
}
async function listing(request: APIRequestContext): Promise<Listing> {
  return apiJson(request, "/api/v1/analysis/tickers");
}
async function health(request: APIRequestContext, ticker: string): Promise<Health> {
  return apiJson(request, `/api/v1/analysis/health${ticker === "SPY" ? "" : `?ticker=${ticker}`}`);
}
async function openAnalysis(page: Page) {
  await page.getByRole("button", { name: /보조지표/ }).first().click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
  await expect(page.locator(".result-caption")).toBeVisible();
}
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
}
/** 분석 검색 요청을 종목별로 센다(ticker 없는 요청 = SPY). */
function trackSearches(page: Page) {
  const seen: { ticker: string; date: string }[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname.endsWith("/api/v1/analysis/search"))
      seen.push({ ticker: url.searchParams.get("ticker") ?? "SPY", date: url.searchParams.get("date") ?? "" });
  });
  return seen;
}
const searchBox = (page: Page) => page.getByRole("combobox", { name: "종목 검색" });
const sidebar = (page: Page) => page.getByTestId("instrument-heading");

// 요청 제한: 로컬 백엔드는 운영과 같은 제한(일반 API 순간 100건·분당 300건, 검색 20·60, 시세 40·120, 같은 주소 기준)을 쓴다.
// 이 파일은 한 주소에서 종목 전환·새로고침·뒤로 가기를 몇 초 사이에 반복하므로, 전체 실행에서 앞선 파일이 쓴 몫과 겹치면 429가 난다.
// real-prices.spec.ts와 같은 방식으로 서비스 제한은 그대로 두고 테스트 쪽에서 관리한다: 차례로 실행하고, 각 테스트 전과 파일이 끝난 뒤
// 토큰 통이 다시 찰 시간(기본 20초 = 순간 한도 ÷ 분당 한도)을 기다린다. 요청 제한을 끈 테스트 백엔드에서는 HISTOCK_RATE_REFILL_MS=0.
// 그리고 각 테스트가 429를 한 번도 받지 않았는지 확인한다(받으면 화면 단언과 별개로 원인을 알린다).
test.describe.configure({ mode: "serial" });
const REFILL_MS = Number(process.env.HISTOCK_RATE_REFILL_MS ?? 20000);
const limited: string[] = [];
test.beforeEach(async ({ page, request }) => {
  test.setTimeout(90000 + REFILL_MS);
  limited.length = 0;
  page.on("response", (r) => {
    if (r.status() === 429) limited.push(new URL(r.url()).pathname);
  });
  if (REFILL_MS > 0) await page.waitForTimeout(REFILL_MS);
  const list = await listing(request);
  test.skip(!list.tickers.some((t) => t.ticker === "QQQ" && t.status === "ready"), "QQQ가 준비된 다중 종목 서버에서만 실행");
});
test.afterEach(() => {
  expect(limited, `요청 제한(429)을 받았습니다: ${limited.join(", ")}. 테스트 간격(HISTOCK_RATE_REFILL_MS)을 확인하세요.`).toEqual([]);
});
// 다음 파일이 비어 있는 토큰 통으로 시작하지 않게 한다.
test.afterAll(async () => {
  test.setTimeout(REFILL_MS + 10000);
  if (REFILL_MS > 0) await new Promise((resolve) => setTimeout(resolve, REFILL_MS));
});

test("search box lists only supported tickers with exchange and status, filters by aliases and refuses unsupported names", async ({ page, request }) => {
  const errors = collectErrors(page);
  const list = await listing(request);
  await page.goto("/service");
  await expect(sidebar(page)).toContainText("SPY");
  const box = searchBox(page);
  await expect(box).toHaveAttribute("placeholder", "SPY · SPDR S&P 500");
  await box.click();
  const options = page.getByRole("listbox", { name: "지원 종목" }).getByRole("option");
  await expect(options).toHaveCount(list.tickers.length);
  await expect(options.filter({ hasText: "QQQ" })).toContainText("NASDAQ");
  await expect(options.filter({ hasText: "QQQ" })).toContainText("분석 가능");
  await expect(options.filter({ hasText: "SPY" })).toContainText("현재");
  const aliases: [string, string][] = [["나스닥 100", "QQQ"], ["nasdaq100", "QQQ"], ["invesco", "QQQ"], ["s&p 500", "SPY"], ["에스앤피", "SPY"]];
  if (list.tickers.some((t) => t.ticker === "NVDA")) aliases.push(["엔비디아", "NVDA"], ["nvidia", "NVDA"]);
  for (const [query, expected] of aliases) {
    await box.fill(query);
    await expect(options).toHaveCount(1);
    await expect(options.first()).toHaveAttribute("data-ticker", expected);
  }
  for (const unsupported of ["AAPL", "TSLA", "MSFT", "애플"]) {
    await box.fill(unsupported);
    await expect(options).toHaveCount(0);
    await expect(page.getByTestId("ticker-no-match")).toContainText("지원 종목이 없어요");
    await box.press("Enter");
    await expect(page).toHaveURL("/service");
  }
  // Escape는 목록을 닫고, 한 번 더 누르면 검색어를 지운다. 바깥 클릭도 닫는다.
  await box.fill("q");
  await box.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await box.press("Escape");
  await expect(box).toHaveValue("");
  await box.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.mouse.click(1550, 1000); // 목록·검색창 바깥(작업 영역 오른쪽 아래)
  await expect(page.getByRole("listbox")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("keyboard: arrows and Enter open QQQ; the page shows only QQQ names, exchange, VXN risk index and QQQ analysis", async ({ page, request }) => {
  const errors = collectErrors(page);
  const searches = trackSearches(page);
  const qh = await health(request, "QQQ");
  const api = await apiJson(request, `/api/v1/analysis/search?ticker=QQQ&date=${qh.date_end}&method=hybrid&cases=5&explain=true`);
  await page.goto("/service");
  const box = searchBox(page);
  await box.focus();
  await box.fill("qq");
  await box.press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toHaveAttribute("data-ticker", "QQQ");
  const switchedAt = searches.length; // 여기까지는 SPY 화면의 정상 요청
  await box.press("Enter");
  await expect(page).toHaveURL("/service?ticker=QQQ");
  await expect(sidebar(page)).toContainText("QQQ · 미국 ETF");
  await expect(sidebar(page)).toContainText("Invesco QQQ");
  await expect(page.locator(".exchange")).toHaveText("NASDAQ");
  await expect(page.getByTestId("sidebar-harx-index")).toHaveText("VXN");
  await expect(page.getByTestId("footer-instrument")).toContainText("QQQ · USD");
  await expect(box).toHaveAttribute("placeholder", "QQQ · Invesco QQQ");
  await openAnalysis(page);
  await expect(page.locator(".result-caption")).toContainText(qh.date_end);
  await expect(page.locator("#analysis-date-range")).toContainText(`${qh.date_start} ~ ${qh.date_end}`);
  await expect(page.getByLabel("분석 기준일", { exact: true })).toHaveAttribute("max", qh.date_end);
  await expect(page.getByTestId("volatility").locator("xpath=..")).toContainText("HAR-X(VXN)");
  await expect(page.getByTestId("market-harx-index")).toContainText("VXN");
  await expect(page.getByTestId("market-vix")).toContainText("CNN 입력 공포지수");
  // 사례는 QQQ 응답 그대로(같은 종목 안 검색). 표는 날짜를 YYYY.MM.DD로 적는다.
  for (const c of api.cases as { date: string }[]) await expect(page.locator(".analysis-section")).toContainText(c.date.replaceAll("-", "."));
  // QQQ 화면에 SPY 이름·분석이 남지 않는다
  await expect(page.locator(".layout")).not.toContainText("SPDR");
  await expect(page.locator(".layout")).not.toContainText("S&P 500");
  expect(searches.slice(switchedAt).filter((s) => s.ticker !== "QQQ"), "전환 뒤에는 QQQ 분석만 요청한다").toEqual([]);
  expect(searches.slice(switchedAt).length).toBeGreaterThan(0);
  // 종목정보 탭도 QQQ
  await page.getByRole("button", { name: "종목정보" }).click();
  await expect(page.getByTestId("instrument-info")).toContainText("Invesco QQQ Trust");
  await expect(page.getByTestId("instrument-info")).toContainText("VXN");
  await expect(page.getByTestId("instrument-info")).toContainText(`${qh.date_start} ~ ${qh.date_end}`);
  expect(errors).toEqual([]);
});

// Phase 16: 사전 등록 평가를 통과한 개별 주식 NVDA. QQQ와 같은 등록부 경로라 화면 규칙도 같다(종목 안 검색, VXN HAR-X, 종목 시세만).
test("NVDA opens from its Korean name: individual-stock names, VXN risk index, NVDA-only cases and prices", async ({ page, request }) => {
  const list = await listing(request);
  test.skip(!list.tickers.some((t) => t.ticker === "NVDA" && t.status === "ready"), "NVDA가 준비된 서버에서만 실행");
  const errors = collectErrors(page);
  const searches = trackSearches(page);
  const symbols = new Set<string>();
  let switched = false; // 전환 전 SPY 화면의 정상 시세 요청은 세지 않는다
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (switched && url.pathname.endsWith("/api/v1/prices")) symbols.add(url.searchParams.get("symbol") ?? "");
  });
  const nh = await health(request, "NVDA");
  const api = await apiJson(request, `/api/v1/analysis/search?ticker=NVDA&date=${nh.date_end}&method=hybrid&cases=5&explain=true`);
  expect(api.ticker).toBe("NVDA");
  await page.goto("/service");
  // SPY 화면의 첫 분석·시세 요청이 끝난 뒤 전환한다(요청 이벤트가 테스트에 늦게 도착해 전환 뒤 요청으로 세지는 것을 막음).
  await expect(sidebar(page)).toContainText("SPY");
  await page.waitForLoadState("networkidle");
  const box = searchBox(page);
  await box.fill("엔비디아");
  const switchedAt = searches.length;
  switched = true;
  await box.press("Enter");
  await expect(page).toHaveURL("/service?ticker=NVDA");
  await expect(sidebar(page)).toContainText("NVDA · 미국 개별 주식");
  await expect(sidebar(page)).toContainText("NVIDIA");
  await expect(page.locator(".exchange")).toHaveText("NASDAQ");
  await expect(page.getByTestId("sidebar-harx-index")).toHaveText("VXN");
  await openAnalysis(page);
  await expect(page.locator(".result-caption")).toContainText(nh.date_end);
  await expect(page.locator("#analysis-date-range")).toContainText(`${nh.date_start} ~ ${nh.date_end}`);
  await expect(page.getByTestId("volatility").locator("xpath=..")).toContainText("HAR-X(VXN)");
  await expect(page.getByTestId("market-vix")).toContainText("CNN 입력 공포지수");
  for (const c of api.cases as { date: string }[]) await expect(page.locator(".analysis-section")).toContainText(c.date.replaceAll("-", "."));
  await expect(page.locator(".layout")).not.toContainText("SPDR");
  await expect(page.locator(".layout")).not.toContainText("Invesco");
  expect(searches.slice(switchedAt).filter((s) => s.ticker !== "NVDA"), "NVDA 화면은 NVDA 분석만 요청한다").toEqual([]);
  await expect(page.getByTestId("price-source")).not.toHaveAttribute("data-status", "loading");
  expect([...symbols], "NVDA 화면은 NVDA 시세만 요청한다").toEqual(["NVDA"]);
  await expect(page.getByTestId("price-source")).not.toHaveAttribute("data-status", "snapshot");
  await page.getByRole("button", { name: "종목정보" }).click();
  await expect(page.getByTestId("instrument-info")).toContainText("NVIDIA Corporation");
  await expect(page.getByTestId("instrument-info")).toContainText("엔비디아");
  // 지원 종목은 서버 목록 그대로이고, 연구 판정 문구(평가·기준 통과)는 서비스 화면에 두지 않는다.
  await expect(page.getByTestId("instrument-info")).toContainText(`현재 지원 종목은 ${list.tickers.map((t) => t.ticker).join(", ")}입니다`);
  await expect(page.getByTestId("instrument-info")).not.toContainText("기준을 통과");
  await expect(page.getByTestId("instrument-info")).toContainText(`${nh.date_start} ~ ${nh.date_end}`);
  expect(errors).toEqual([]);
});

test("switching keeps a valid chosen date and view; back/forward and refresh restore the right ticker", async ({ page, request }) => {
  const errors = collectErrors(page);
  const searches = trackSearches(page);
  await page.goto("/service");
  await openAnalysis(page);
  await page.getByLabel("분석 기준일", { exact: true }).fill("2020-03-16");
  await page.getByLabel("분석 방식", { exact: true }).selectOption("e7_cnn");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  await searchBox(page).fill("QQQ");
  await searchBox(page).press("Enter");
  await expect(page).toHaveURL("/service?ticker=QQQ");
  // AI 보조지표 패널·날짜·방식이 이어진다
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  await expect(page.getByLabel("분석 방식", { exact: true })).toHaveValue("e7_cnn");
  await expect(sidebar(page)).toContainText("QQQ");
  // QQQ 이력은 2008년 위기부터 검색 후보다(2020-03-16 하이브리드 상위 10개에 2008년 사례).
  const qqq = await apiJson(request, "/api/v1/analysis/search?ticker=QQQ&date=2020-03-16&method=hybrid&cases=10&explain=false");
  expect(qqq.cases.some((c: { date: string }) => c.date.startsWith("2008")), "2020 위기 질의에서 2008 사례가 검색된다").toBe(true);
  // 뒤로 가기: SPY의 같은 분석(보관된 결과, 다시 요청하지 않음)
  const before = searches.length;
  await page.goBack();
  await expect(page).toHaveURL("/service");
  await expect(sidebar(page)).toContainText("SPY");
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  expect(searches.length, "보관된 SPY 결과를 다시 요청하지 않는다").toBe(before);
  await page.goForward();
  await expect(page).toHaveURL("/service?ticker=QQQ");
  await expect(sidebar(page)).toContainText("QQQ");
  // 새로고침: 종목은 주소에 남는다(날짜는 기존 정책대로 최신으로 다시 연다)
  await page.reload();
  await expect(sidebar(page)).toContainText("QQQ");
  await openAnalysis(page);
  const qh = await health(request, "QQQ");
  await expect(page.locator(".result-caption")).toContainText(qh.date_end);
  // 메뉴 '시장 분석'은 마지막 종목으로 돌아온다
  await page.getByRole("navigation", { name: "주 메뉴" }).getByRole("link", { name: "이용 가이드" }).click();
  await expect(page).toHaveURL("/guide");
  await page.getByRole("navigation", { name: "주 메뉴" }).getByRole("link", { name: "시장 분석" }).click();
  await expect(page).toHaveURL("/service?ticker=QQQ");
  expect(errors).toEqual([]);
});

test("a date outside the new ticker's range moves to the nearest analyzable date and says why", async ({ page, request }) => {
  const [sh, qh] = await Promise.all([health(request, "SPY"), health(request, "QQQ")]);
  // 시작 전 날짜(주소로 넘어온 값)
  await page.goto("/service?ticker=QQQ&date=2001-01-02");
  await expect(page).toHaveURL("/service?ticker=QQQ");
  await expect(page.getByTestId("ticker-date-notice")).toContainText(`선택한 날짜 2001-01-02는 QQQ의 분석 가능 기간(${qh.date_start} ~ ${qh.date_end}) 밖`);
  await expect(page.getByTestId("ticker-date-notice")).toContainText(`${qh.date_start}로 옮겨`);
  // QQQ 최신일이 SPY보다 늦으면, QQQ 최신일을 고른 채 SPY로 바꿀 때 SPY 최신일로 옮긴다
  if (qh.date_end > sh.date_end) {
    await page.goto(`/service?ticker=QQQ&date=${qh.date_end}`);
    await openAnalysis(page);
    await expect(page.locator(".result-caption")).toContainText(qh.date_end);
    await searchBox(page).fill("SPY");
    await searchBox(page).press("Enter");
    await expect(page).toHaveURL("/service");
    await expect(page.getByTestId("ticker-date-notice")).toContainText(`선택한 날짜 ${qh.date_end}는 SPY의 분석 가능 기간`);
    await expect(page.locator(".result-caption")).toContainText(sh.date_end);
  }
});

test("unsupported or malformed tickers in the address fall back to SPY with a notice and never reach the analysis API", async ({ page }) => {
  const searches = trackSearches(page);
  for (const [raw, shown] of [["AAPL", "AAPL"], ["%3Cscript%3E", "<script>"], ["qq%20q", "qq q"]] as const) {
    await page.goto(`/service?ticker=${raw}&date=2020-03-16`);
    await expect(page).toHaveURL("/service");
    await expect(page.getByTestId("ticker-notice")).toContainText(`'${shown}'은(는) 지원하지 않는 종목`);
    await expect(page.getByTestId("ticker-notice")).toContainText("SPY, QQQ");
    await expect(sidebar(page)).toContainText("SPY");
  }
  expect(searches.filter((s) => s.ticker !== "SPY")).toEqual([]);
  // 소문자·공백은 표준 표기로 고친다
  await page.goto("/service?ticker=%20qqq%20");
  await expect(page).toHaveURL("/service?ticker=QQQ");
  await expect(sidebar(page)).toContainText("QQQ");
});

test("a late answer for the previous ticker never overwrites the new ticker's screen (fast switching)", async ({ page, request }) => {
  const errors = collectErrors(page);
  const qh = await health(request, "QQQ");
  const qqq = await apiJson(request, `/api/v1/analysis/search?ticker=QQQ&date=${qh.date_end}&method=hybrid&cases=5&explain=true`);
  let delayed = 0;
  // SPY 검색(ticker 없음) 응답만 2.5초 늦게 돌려준다.
  await page.route("**/api/v1/analysis/search?**", async (route: Route) => {
    if (new URL(route.request().url()).searchParams.get("ticker")) return route.continue();
    delayed++;
    const response = await route.fetch();
    await new Promise((r) => setTimeout(r, 2500));
    return route.fulfill({ response }).catch(() => undefined);
  });
  await page.goto("/service");
  await page.getByRole("button", { name: /보조지표/ }).first().click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
  // SPY 응답이 오기 전에 QQQ → SPY → QQQ로 빠르게 바꾼다
  for (const next of ["QQQ", "SPY", "QQQ"]) {
    await searchBox(page).fill(next);
    await searchBox(page).press("Enter");
  }
  await expect(page).toHaveURL("/service?ticker=QQQ");
  await expect(page.locator(".result-caption")).toContainText(qh.date_end);
  await page.waitForTimeout(3500); // 늦은 SPY 응답이 도착할 시간
  expect(delayed).toBeGreaterThan(0);
  await expect(sidebar(page)).toContainText("QQQ");
  await expect(page.locator(".result-caption")).toContainText(qh.date_end);
  await expect(page.getByTestId("volatility").locator("xpath=..")).toContainText("HAR-X(VXN)");
  for (const c of qqq.cases as { date: string }[]) await expect(page.locator(".analysis-section")).toContainText(c.date.replaceAll("-", "."));
  expect(errors).toEqual([]);
});

test("price requests follow the ticker: the QQQ page asks only for QQQ prices and never shows the SPY development snapshot", async ({ page }) => {
  const symbols = new Set<string>();
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname.endsWith("/api/v1/prices")) symbols.add(url.searchParams.get("symbol") ?? "");
  });
  await page.goto("/service?ticker=QQQ");
  await openAnalysis(page);
  await expect(page.getByTestId("price-source")).not.toHaveAttribute("data-status", "loading");
  expect([...symbols]).toEqual(["QQQ"]);
  await expect(page.getByTestId("price-source")).not.toHaveAttribute("data-status", "snapshot");
  await expect(page.getByTestId("price-source")).not.toContainText("로컬 저장본");
});

test("QQQ keeps the after-20 comparison: latest date stays unobserved, Top 5 after flows are past QQQ cases", async ({ page, request }) => {
  const qh = await health(request, "QQQ");
  await page.goto("/service?ticker=QQQ");
  await openAnalysis(page);
  await expect(page.locator(".result-caption")).toContainText(qh.date_end);
  const chart = page.getByTestId("chart");
  await expect(chart).toHaveAttribute("data-total", "40");
  await expect(chart.getByTestId("after-zone")).toHaveAttribute("data-observed", "0");
  await expect(chart.getByTestId("after-unobserved")).toContainText("관측 전");
  await expect(page.getByTestId("after-flows")).toBeVisible();
  await expect(page.getByTestId("after-flow-line")).toHaveCount(5);
  // 과거 날짜: 이후 구간이 관측되어 있다(위험 추정과 구분)
  await page.getByLabel("분석 기준일", { exact: true }).fill("2020-03-16");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  // Top 5 비교 화면은 그대로 열려 있다: 과거 기준일의 이후 20거래일은 관측됨
  await expect(page.getByTestId("chart").getByTestId("after-zone")).toHaveAttribute("data-observed", "20");
  await expect(page.getByTestId("chart").getByTestId("after-unobserved")).toHaveCount(0);
});

test("a ticker still loading right after the server starts is shown as preparing and updates without a reload", async ({ page, request }) => {
  // 첫 목록 응답만 실제 서버 목록에서 QQQ를 읽는 중(status=loading)으로 바꾸고, 그다음 요청에는 미리 받은 같은 실제 목록(ready)을 준다
  // (응답 횟수를 정확히 세기 위해 두 응답 모두 여기서 준다).
  const real = await listing(request);
  const loading = { ...real, tickers: real.tickers.map((t) => (t.ticker === "QQQ" ? { ...t, status: "loading" } : t)) };
  let calls = 0;
  await page.route("**/api/v1/analysis/tickers", async (route: Route) => {
    calls += 1;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(calls === 1 ? loading : real) });
  });
  await page.goto("/service");
  await searchBox(page).click();
  const qqq = page.getByRole("listbox", { name: "지원 종목" }).getByRole("option").filter({ hasText: "QQQ" });
  await expect(qqq).toContainText("데이터 준비 중");
  await expect(qqq).not.toHaveAttribute("aria-disabled", "true"); // 준비 중은 고를 수 있다(분석은 서버가 다 읽을 때까지 기다림)
  await expect(qqq).toContainText("분석 가능", { timeout: 10000 }); // 몇 초 안에 다시 받아 바뀐다(새로고침 없음)
  expect(calls, "준비가 끝난 뒤에는 더 받지 않는다").toBe(2);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("the search box is usable by touch and the QQQ page does not overflow horizontally", async ({ page }) => {
    await page.goto("/service");
    const box = searchBox(page);
    await expect(box).toBeVisible();
    await box.tap();
    const qqq = page.getByRole("option").filter({ hasText: "QQQ" });
    await expect(qqq).toBeVisible();
    const size = await qqq.boundingBox();
    expect(size!.height).toBeGreaterThanOrEqual(44);
    await qqq.tap();
    await expect(page).toHaveURL("/service?ticker=QQQ");
    await expect(sidebar(page)).toContainText("QQQ");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // 바깥을 누르면 닫힌다
    await box.tap();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.touchscreen.tap(195, 800); // 목록 바깥(화면 아래쪽)
    await expect(page.getByRole("listbox")).toHaveCount(0);
  });
});
