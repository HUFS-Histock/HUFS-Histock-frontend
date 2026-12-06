import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/**
 * Phase 13: 실제 시세 제공자(로컬 내부 검증용) E2E. route로 흉내 내는 값이 없다.
 * HISTOCK_REAL_PRICES=1이고 백엔드에 실제 제공자(PRICE_PROVIDER=tiingo 등)가 켜져 있을 때만 실행한다.
 * 실제 시세 값은 단언·로그·파일에 남기지 않는다(Tiingo 무료 플랜은 영구 저장 금지). 개수·날짜·상태·대조 결과만 확인한다.
 * 실행 설정은 trace·실패 스크린샷을 끄고 돌린다(Phase 13 검증 스크립트 참고).
 * Phase 13-C: AI 응답에 이후 흐름(path_after)이 있으면 기준일 이후 20거래일 실제 일봉과 그 대조 결과도 확인한다.
 */
test.skip(!process.env.HISTOCK_REAL_PRICES, "실제 시세 제공자 검증 전용(HISTOCK_REAL_PRICES=1)");
// 로컬 실행 백엔드는 운영과 같은 요청 제한(시세 순간 40건·분당 120건, 같은 주소 기준)을 쓴다. 여러 작업자가 동시에 돌면
// 한 사용자보다 훨씬 많은 요청이 몰려 429가 나므로, 이 파일의 테스트는 한 작업자에서 차례로 실행한다.
test.describe.configure({ mode: "serial" });

const MA_COLORS = ["#61c943", "#ff5965", "#ff9b43", "#ac6eef"]; // 5·20·60·120일
const SHOTS = process.env.HISTOCK_REAL_SHOTS; // 사용자 본인 확인용 임시 폴더(공유·커밋 금지)

async function hoverPlot(page: Page, svg: Locator, horizontal: number, vertical: number) {
  const point = await svg.evaluate((node, position) => {
    const s = node as SVGSVGElement;
    const { width, height } = s.viewBox.baseVal;
    const p = new DOMPoint(22.5 + (width - 95) * position.horizontal, 24 + (height - 54) * position.vertical).matrixTransform(s.getScreenCTM()!);
    return { x: p.x, y: p.y };
  }, { horizontal, vertical });
  await page.mouse.move(point.x, point.y);
}
async function openAnalysis(page: Page) {
  await page.getByRole("button", { name: /보조지표/ }).first().click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
}
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

test("real provider: candles, volume, four moving averages, periods, zoom, pan and crosshair agree with the AI data", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const live = await request.get(`/api/v1/prices?symbol=SPY&start=${health.date_end}&end=${health.date_end}&lookback=239`);
  expect(live.status(), "실제 제공자가 켜진 백엔드가 필요하다").toBe(200);
  const body = await live.json();
  await page.goto("/service");
  const source = page.getByTestId("price-source");
  await expect(source).toHaveAttribute("data-status", "api");
  await expect(source).toContainText(body.sourceName);
  await expect(source).toContainText("분할·배당 수정주가");
  await expect(source).toContainText("실시간 아님");
  if (body.licenseScope === "internal") await expect(source).toContainText("내부 검증용");
  // 분석 응답이 오면 현재 기준일 20거래일 수익률을 AI 데이터와 대조한다.
  await expect(source).toHaveAttribute("data-consistency", "ok");
  await expect(source).toHaveAttribute("title", /20거래일 수익률 대조: \d+개 구간 일치/);
  await expect(page.locator(".ohlc time")).toHaveText(health.date_end);
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", health.date_end);
  await expect(page.getByTestId("footer-sources")).toContainText(`시세 최신 ${body.dataDate}`);
  if (body.dataDate > health.date_end)
    await expect(page.getByTestId("price-date-note")).toContainText(`시세는 ${body.dataDate}까지 받았지만`);
  else await expect(page.getByTestId("price-date-note")).toHaveCount(0);
  await expect(page.locator(".sidebar")).toContainText(`${health.date_end} 외부 시세 종가 기준`);
  await expect(page.locator(".stock-change")).not.toHaveText("가격 데이터 미제공");

  // 캔들·거래량·이동평균 4종(120거래일 보기는 120일선이 첫 캔들부터 이어진다)
  const chart = page.getByTestId("chart").first();
  await expect(chart.getByTestId("candle")).toHaveCount(120);
  await expect(chart.getByTestId("volume-bar")).toHaveCount(120);
  for (const color of MA_COLORS)
    await expect(chart.locator(`[data-zoom-plot="price"] path[stroke="${color}"]`)).toHaveCount(1);
  const ma120 = await chart.locator('[data-zoom-plot="price"] path[stroke="#ac6eef"]').getAttribute("d");
  expect(ma120!.match(/[ML]/g)!.length).toBe(120);
  await shot(page, "real-chart-120");
  for (const n of [20, 60, 120]) {
    await page.getByRole("button", { name: `${n}거래일`, exact: true }).click();
    await expect(chart.getByTestId("candle")).toHaveCount(n);
    await expect(chart.getByTestId("volume-bar")).toHaveCount(n);
  }
  // 확대·이동·크로스헤어
  const plot = chart.locator('[data-zoom-plot="price"]');
  await hoverPlot(page, plot, 0.75, 0.5);
  await page.mouse.wheel(0, -160);
  // 확대 애니메이션 중간값이 아니라 끝난 뒤의 표시 개수를 기다린다(app.spec 확대 테스트와 같은 휠 입력 → 74개).
  await expect(chart).toHaveAttribute("data-count", "74");
  await expect(chart).toHaveAttribute("data-zoomed", "true");
  await expect(chart.getByTestId("volume-bar")).toHaveCount(74);
  await expect(chart.getByTestId("candle")).toHaveCount(74);
  const before = Number(await chart.getAttribute("data-start"));
  await page.mouse.wheel(-150, 0);
  await expect.poll(async () => Number(await chart.getAttribute("data-start"))).toBeLessThan(before);
  await hoverPlot(page, plot, 0.5, 0.4);
  await expect(chart.getByTestId("crosshair-date")).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
  await expect(chart.getByTestId("crosshair-price")).toHaveCount(1);
  await shot(page, "real-chart-zoom-crosshair");
  expect(errors).toEqual([]);
});

test("real provider: Top 5 hover overlays and click split comparisons use real windows that match each case", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByTestId("volatility")).toBeVisible();
  const buttons = page.locator(".case-strip button");
  await expect(buttons).toHaveCount(5);
  const source = page.getByTestId("price-source");
  // 질의일 + 사례 5개(시세가 있는 구간)의 수익률이 모두 AI 데이터와 맞아야 한다.
  await expect(source).toHaveAttribute("title", /20거래일 수익률 대조: 6개 구간 일치/);
  // 이후 흐름이 있는 AI면 사례 5개의 이후 20거래일(실제 일봉)도 AI 결과와 맞아야 한다. 최신 기준일의 이후 구간은 관측 전.
  const after = (await page.getByTestId("after-toggle").count()) > 0;
  if (after) await expect(source).toHaveAttribute("title", /이후 구간 대조: 5개 중 5개 일치/);
  for (let i = 0; i < 5; i++) {
    await buttons.nth(i).hover();
    await expect(page.getByTestId("comparison-line")).toHaveCount(1);
    await buttons.nth(i).press("Enter");
    await expect(page.getByTestId("chart")).toHaveCount(2);
    const [past, current] = [page.locator(".split section").nth(0), page.locator(".split section").nth(1)];
    await expect(past.getByTestId("candle")).toHaveCount(20);
    await expect(past.getByTestId("volume-bar")).toHaveCount(20);
    await expect(current.getByTestId("candle")).toHaveCount(20);
    if (after) {
      await expect(past.getByTestId("after-candle")).toHaveCount(20);
      await expect(past.getByTestId("after-volume-bar")).toHaveCount(20);
      await expect(current.getByTestId("after-candle")).toHaveCount(0);
      await expect(current.getByTestId("after-unobserved")).toContainText("관측 전");
    }
    await expect(page.getByTestId("selected-scores")).toBeVisible();
    if (i === 0) await shot(page, "real-split-top1");
    if (i === 0 && after) await shot(page, "real-after-flows");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("chart")).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test("real provider: a historical date gets its own real window and observed after-window; 390px has no overflow", async ({ page }) => {
  await page.goto("/service");
  await openAnalysis(page);
  await page.getByLabel("분석 기준일", { exact: true }).fill("2020-03-16");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".ohlc time")).toHaveText("2020-03-16");
  await expect(page.getByTestId("candle")).toHaveCount(20);
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-consistency", "ok");
  await expect(page.getByTestId("price-date-note")).toHaveCount(0);
  if ((await page.getByTestId("after-toggle").count()) > 0) {
    // 과거 기준일: 이후 20거래일이 모두 관측된 실제 결과. 질의일 + 사례 5개의 이후 구간이 AI 결과와 맞는다.
    await expect(page.getByTestId("after-candle")).toHaveCount(20);
    await expect(page.getByTestId("after-zone")).toHaveAttribute("data-observed", "20");
    await expect(page.getByTestId("price-source")).toHaveAttribute("title", /이후 구간 대조: 6개 중 6개 일치/);
    await shot(page, "real-past-2020-03-16");
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/service");
  await expect(page.getByTestId("candle")).toHaveCount(120);
  await openAnalysis(page);
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("chart")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await shot(page, "real-mobile-390");
});

test("real provider: a date a few trading days before the data end shows only the observed after days", async ({ page, request }) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const near = new Date(Date.parse(health.date_end) - 7 * 86400000).toISOString().slice(0, 10);
  const raw = await (await request.get(`/api/v1/analysis/search?date=${near}&cases=5&method=hybrid&explain=true`)).json();
  test.skip(!raw.query.path_after, "이후 흐름(path_after)이 없는 이전 AI");
  const n: number = raw.query.path_after.observed;
  await page.goto("/service");
  await openAnalysis(page);
  await page.getByLabel("분석 기준일", { exact: true }).fill(raw.query.date);
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".ohlc time")).toHaveText(raw.query.date);
  await expect(page.getByTestId("after-zone")).toHaveAttribute("data-observed", String(n));
  await expect(page.getByTestId("after-candle")).toHaveCount(n);
  await expect(page.getByTestId("after-unobserved")).toContainText("미확정");
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-consistency", "ok");
  await shot(page, "real-partial-after");
});
