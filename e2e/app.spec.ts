import { test, expect } from "./support/test";
import type { APIRequestContext, Locator, Page } from "@playwright/test";
import type { Snapshot } from "../src/lib/api";
import { saveShot } from "./support/artifacts";

// 시세 API 고정 픽스처: 아래 기존 테스트의 기대값은 snapshot.json에서 계산하므로 시세 응답도 같은 저장본으로 만든다.
// 실행 중인 백엔드의 시세 설정(미설정·실데이터)과 관계없이 결정적으로 동작하게 하기 위한 것이며, 테스트 본문과 단언은 그대로다.
// 저장본에 없는 현재 기준일 구간은 실제 API처럼 404 PRICE_DATA_NOT_FOUND(시세가 없으면 다른 날짜 일봉을 쓰지 않는지 확인용).
// 저장본에 없는 과거 사례 구간(lookback=20 또는 이후 구간까지 20+n, 다른 분석 방식의 사례 등)은 테스트 전용 합성 일봉으로 채운다(기존 테스트는 그 가격을 단언하지 않음).
// 시세 API 자체의 동작은 e2e/prices.spec.ts에서 검증한다.
test.beforeEach(async ({ page, request }) => {
  const snapshot: Snapshot = await (await request.get("/snapshot.json")).json();
  await page.route("**/api/v1/prices?**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const end = params.get("end")!, lookback = Number(params.get("lookback") ?? 0);
    const index = snapshot.prices.findIndex((p) => p.date === end);
    // 사례 구간 요청(lookback 20, 이후 구간까지면 20 + n)과 과거 기준일의 이후 구간 요청(lookback n)은 저장본에 없으면 합성 일봉.
    if (index < 0 && lookback !== 239) {
      const candles: Snapshot["prices"] = [];
      for (let t = Date.parse(end); candles.length < lookback + 1; t -= 86400000) {
        const day = new Date(t).getUTCDay();
        if (day === 0 || day === 6) continue;
        const close = 100 + candles.length;
        candles.unshift({ date: new Date(t).toISOString().slice(0, 10), open: close, high: close + 1, low: close - 1, close, volume: 1000 });
      }
      return route.fulfill({
        json: {
          symbol: "SPY", currency: "USD", interval: "1day", source: "synthetic-fixture", sourceName: "테스트 합성 데이터(실제 아님)",
          adjustment: "split_dividend", adjustmentNote: "E2E 합성 픽스처", dataDate: snapshot.dataDate, start: end, end,
          lookback, fetchedAt: new Date().toISOString(), stale: false, candles,
        },
      });
    }
    if (index < 0)
      return route.fulfill({ status: 404, json: { code: "PRICE_DATA_NOT_FOUND", message: `${end}~${end} 기간에 거래일 데이터가 없습니다.` } });
    let first = index;
    while (first > 0 && index - first < lookback && Date.parse(snapshot.prices[first].date) - Date.parse(snapshot.prices[first - 1].date) <= 5 * 86400000)
      first--;
    return route.fulfill({
      json: {
        symbol: "SPY", currency: "USD", interval: "1day", source: "snapshot-fixture", sourceName: "테스트 고정 데이터(snapshot.json)",
        adjustment: "split_dividend", adjustmentNote: "E2E 고정 픽스처", dataDate: snapshot.dataDate, start: end, end,
        lookback: index - first, fetchedAt: new Date().toISOString(), stale: false, candles: snapshot.prices.slice(first, index + 1),
      },
    });
  });
});
/**
 * 개발용 저장본(public/snapshot.json)이 실행 중인 AI의 최신 기준일(health.date_end)과 같은지 먼저 확인한다.
 * 화면은 최신 기준일로 열리고 위 시세 픽스처는 저장본으로 만들기 때문에, 최신 기준일의 240거래일·Top 5를 단언하는 테스트는
 * 두 날짜가 같아야 의미가 있다. 다르면(AI 데이터 갱신 후 저장본을 그대로 둔 경우) 엉뚱한 단언 실패 대신 갱신 방법을 알리고 멈춘다.
 * 단언 자체는 바꾸지 않는다. 갱신: zsh ../HUFS-Histock-backend/scripts/local-stack.sh snapshot
 */
async function currentSnapshot(request: APIRequestContext): Promise<Snapshot> {
  const [snapshot, health] = await Promise.all([
    request.get("/snapshot.json").then((r) => r.json() as Promise<Snapshot>),
    request.get("/api/v1/analysis/health").then((r) => r.json() as Promise<{ date_end: string }>),
  ]);
  expect(
    snapshot.dataDate,
    `개발용 저장본 기준일 ${snapshot.dataDate} ≠ AI health.date_end ${health.date_end}. ` +
      "저장본을 갱신하세요: zsh ../HUFS-Histock-backend/scripts/local-stack.sh snapshot",
  ).toBe(health.date_end);
  return snapshot;
}
async function openAnalysis(page: Page) {
  await page
    .getByRole("button", { name: /보조지표/, exact: false })
    .first()
    .click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
}
// 기준일 이후 20거래일 표시(Phase 13-C)는 e2e/after-window.spec.ts에서 검증한다. 이 함수를 부른 뒤의 단언은
// 기존 20거래일 화면(이후 구간 표시 끔) 기준이다. 이후 흐름(path_after)이 없는 이전 AI 응답이면 토글이 없어 아무것도 하지 않는다.
async function hideAfterWindow(page: Page) {
  await expect(page.locator(".case-strip button").first()).toBeVisible();
  const toggle = page.getByTestId("after-toggle");
  if (!(await toggle.count())) return;
  if ((await toggle.getAttribute("aria-pressed")) === "true") await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
}
async function hoverPlot(page: Page, svg: Locator, horizontal: number, vertical: number) {
  const point = await svg.evaluate((node, position) => {
    const svg = node as SVGSVGElement;
    const { width, height } = svg.viewBox.baseVal;
    const p = new DOMPoint(22.5 + (width - 95) * position.horizontal, 24 + (height - 54) * position.vertical).matrixTransform(svg.getScreenCTM()!);
    return { x: p.x, y: p.y };
  }, { horizontal, vertical });
  await page.mouse.move(point.x, point.y);
}
// A clipped label stays in the DOM, so compare each date label with the axis clip (or the SVG when unclipped).
async function cutDateTicks(scope: Locator) {
  return scope.getByRole("img", { name: /날짜 축$/ }).evaluateAll((axes) =>
    axes.flatMap((axis) => {
      const svg = axis as SVGSVGElement;
      const clip = svg.querySelector("g[clip-path]") ? svg.querySelector("clipPath rect") : null;
      const right = clip ? Number(clip.getAttribute("width")) : svg.viewBox.baseVal.width;
      return [...svg.querySelectorAll<SVGTextElement>('[data-testid="date-tick"]')]
        .filter((tick) => {
          const box = tick.getBBox();
          return box.x < 0 || box.x + box.width > right;
        })
        .map((tick) => tick.textContent);
    }),
  );
}

test('crosshair labels replace the dot, track cursor height and stay inside single/split/mobile charts', async ({ page, request }) => {
  const snapshot = await currentSnapshot(request);
  const firstDate = snapshot.prices.slice(-120)[0].date;
  const searched = page.waitForResponse((r) => r.url().includes('/api/v1/analysis/search?') && r.ok());
  await page.goto('/service');
  await expect(page.getByTestId('candle')).toHaveCount(120);
  // 캔들은 시세 응답으로 먼저 그려지고, 분석 응답이 늦게 오면 차트 데이터(흐름)가 바뀌어 십자선이 지워진다(Chart.tsx, 의도된 동작).
  // 분석 응답을 받은 뒤 호버하고, 그 사이 다시 그려져 지워졌으면 같은 위치에 다시 호버한다(단언 값은 그대로).
  await searched;
  const candleChart = page.getByRole('img', { name: '현재 캔들 차트', exact: true });
  await expect(async () => {
    await page.mouse.move(0, 0);
    await hoverPlot(page, candleChart, 0, .25);
    await expect(page.getByTestId('crosshair-date')).toHaveText(firstDate, { timeout: 1000 });
  }).toPass({ timeout: 10000 });
  const firstQuote = snapshot.prices.slice(-120)[0];
  const previousQuote = snapshot.prices.slice(-121)[0];
  const readout = page.getByTestId('quote-readout');
  const formatPrice = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatChange = (current: number, previous: number) => {
    const delta = current - previous;
    return `${delta > 0 ? '▲' : delta < 0 ? '▼' : '−'} ${formatPrice(Math.abs(delta))} (${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta / previous * 100).toFixed(2)}%)`;
  };
  await expect(readout).toHaveAttribute('data-date', firstDate);
  for (const [label, field] of [['시가', 'open'], ['고가', 'high'], ['저가', 'low'], ['종가', 'close']] as const) {
    await expect(readout.locator(`[aria-label="${label}"] b`)).toHaveText(formatPrice(firstQuote[field]));
  }
  await expect(readout.locator('[aria-label="거래량"] b')).toHaveText(firstQuote.volume.toLocaleString('en-US'));
  await expect(page.getByTestId('quote-change')).toHaveText(formatChange(firstQuote.close, previousQuote.close));
  await expect(page.locator('.chart circle')).toHaveCount(0);
  const highPrice = Number((await page.getByTestId('crosshair-price').textContent())!.replaceAll(',', ''));
  const ticks = await candleChart.locator(':scope > g > text').allTextContents();
  expect(highPrice).toBeCloseTo(Number(ticks[1]), 2);
  await hoverPlot(page, candleChart, 0, .75);
  const lowPrice = Number((await page.getByTestId('crosshair-price').textContent())!.replaceAll(',', ''));
  expect(lowPrice).toBeLessThan(highPrice);
  await expect(page.getByTestId('crosshair-date')).toHaveText(firstDate);
  const dateBox = (await page.getByTestId('crosshair-date').boundingBox())!;
  const volumeBox = (await page.getByRole('img', { name: '현재 거래량', exact: true }).boundingBox())!;
  expect(dateBox.y).toBeGreaterThanOrEqual(volumeBox.y + volumeBox.height);
  await page.getByRole('button', { name: '선', exact: true }).click();
  await expect(page.getByTestId('crosshair-price')).toHaveCount(0);
  await hoverPlot(page, page.getByRole('img', { name: '현재 선 차트', exact: true }), 1, .5);
  await expect(page.getByTestId('crosshair-date')).toHaveText(snapshot.dataDate);
  await expect(readout).toHaveAttribute('data-date', snapshot.dataDate);
  // 저장본 마지막 두 거래일의 등락 방향(저장본을 다시 만들면 바뀔 수 있어 데이터에서 계산한다).
  const [lastClose, previousClose] = [snapshot.prices.at(-1)!.close, snapshot.prices.at(-2)!.close];
  await expect(page.getByTestId('quote-change')).toHaveClass(lastClose < previousClose ? /down/ : lastClose > previousClose ? /up/ : /^quote-change $/);
  await expect(page.getByTestId('quote-change')).toHaveText(formatChange(snapshot.prices.at(-1)!.close, snapshot.prices.at(-2)!.close));
  await saveShot(page, { path: 'test-results/crosshair.png', fullPage: true });
  await page.getByRole('link', { name: 'HISTOCK', exact: true }).hover();
  await expect(page.getByTestId('crosshair-date')).toHaveCount(0);
  await expect(page.getByTestId('crosshair-price')).toHaveCount(0);
  await expect(readout).toHaveAttribute('data-date', snapshot.dataDate);
  await openAnalysis(page);
  await hideAfterWindow(page);
  await page.locator('.case-strip button').first().click();
  const pastChart = page.getByRole('img', { name: '과거 선 차트', exact: true });
  await hoverPlot(page, pastChart, 0, .5);
  await expect(page.getByTestId('quote-change').first()).toHaveText('전일 대비 —');
  await hoverPlot(page, pastChart, 1, .5);
  await expect(page.getByTestId('crosshair-date')).toHaveText(snapshot.analysis.cases[0].date);
  await expect(page.getByTestId('crosshair-price')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await pastChart.scrollIntoViewIfNeeded();
  await hoverPlot(page, pastChart, 1, .5);
  await expect(page.getByTestId('crosshair-date')).toHaveText(snapshot.analysis.cases[0].date);
  const chartBox = (await pastChart.boundingBox())!;
  const priceBox = (await page.getByTestId('crosshair-price').boundingBox())!;
  const mobileDateBox = (await page.getByTestId('crosshair-date').boundingBox())!;
  expect(priceBox.x + priceBox.width).toBeLessThanOrEqual(chartBox.x + chartBox.width + 1);
  expect(mobileDateBox.x + mobileDateBox.width).toBeLessThanOrEqual(chartBox.x + chartBox.width + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
test("live API → indicators → every Top 5 hover/split → modes and keyboard restoration", async ({
  page,
  request,
}) => {
  await currentSnapshot(request);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const actual = await (
    await request.get(
      `/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`,
    )
  ).json();
  await page.goto("/service");
  await expect(page.getByTestId("candle")).toHaveCount(120);
  await saveShot(page, { path: "test-results/default.png", fullPage: true });
  await openAnalysis(page);
  await expect(page.getByTestId("volatility")).toHaveText(
    `${(actual.risk.fwd_vol_20d * 100).toFixed(1)}%`,
  );
  await expect(page.locator("tbody tr")).toHaveCount(actual.cases.length);
  await expect(
    page.getByText("분석 기준일 이후 실제 결과:", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".case-strip button")).toHaveCount(actual.cases.length);
  await expect(page.getByTestId("candle")).toHaveCount(20);
  const sidebarBefore = await page.locator(".sidebar").boundingBox();
  const panelBefore = await page.locator(".panel").boundingBox();
  const wide = await page
    .getByTestId("volume-bar")
    .first()
    .getAttribute("width");
  for (let i = 0; i < actual.cases.length; i++) {
    const button = page.getByRole("button", {
      name: `${i + 1}위 ${actual.cases[i].date} 과거 차트 비교`,
    });
    await button.hover();
    await expect(page.getByTestId("comparison-line")).toHaveCount(1);
    expect(
      await page.getByTestId("volume-bar").first().getAttribute("width"),
    ).toBe(wide);
    await page.getByRole("link", { name: "HISTOCK", exact: true }).hover();
    await expect(page.getByTestId("comparison-line")).toHaveCount(0);
    await button.focus();
    await expect(page.getByTestId("comparison-line")).toHaveCount(1);
    await button.press("Enter");
    await expect(page.getByTestId("chart")).toHaveCount(2);
    await expect(page.getByTestId("volume-bar")).toHaveCount(40);
    expect(await cutDateTicks(page.locator(".split"))).toEqual([]);
    await expect(page.locator(".sidebar")).toBeVisible();
    const sidebarAfter = await page.locator(".sidebar").boundingBox();
    const panelAfter = await page.locator(".panel").boundingBox();
    expect(sidebarAfter?.x).toBe(sidebarBefore?.x);
    expect(sidebarAfter?.width).toBe(sidebarBefore?.width);
    expect(panelAfter?.x).toBe(panelBefore?.x);
    expect(panelAfter?.width).toBe(panelBefore?.width);
    if (i === 0)
      await saveShot(page, { path: "test-results/split.png", fullPage: true });
    await page.getByRole("button", { name: "선", exact: true }).click();
    await expect(page.getByTestId("candle")).toHaveCount(0);
    await expect(page.getByTestId("price-line")).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("chart")).toHaveCount(1);
    await button.hover();
    await expect(page.getByTestId("comparison-line")).toHaveCount(1);
    expect(
      await page.getByTestId("volume-bar").first().getAttribute("width"),
    ).toBe(wide);
    if (i === 0)
      await saveShot(page, {
        path: "test-results/hover-line.png",
        fullPage: true,
      });
    await page.getByRole("button", { name: "캔들", exact: true }).click();
  }
  await page.getByRole("link", { name: "HISTOCK", exact: true }).hover();
  await page.getByRole("button", { name: "120거래일", exact: true }).click();
  await expect(page.getByTestId("candle")).toHaveCount(120);
  await page.getByRole("button", { name: "차트 확대", exact: true }).click();
  await expect(page.getByTestId("candle")).toHaveCount(96);
  await openAnalysis(page);
  await expect(page.getByTestId("candle")).toHaveCount(20);
  await expect(page.locator(".case-strip button")).toHaveCount(actual.cases.length);
  await saveShot(page, { path: "test-results/analysis.png", fullPage: true });
  expect(errors).toEqual([]);
});
test("historical live search never reuses unrelated OHLCV; holiday and observed results", async ({
  page,
}) => {
  // 이 기준일(2022-06-17) 구간은 시세 API에 없다고 둔다. 사례 구간 요청은 이후 20거래일까지 받으므로(최대 41개) 앞선 Top 5 요청이
  // 그 날짜를 담을 수 있다(예: 2022-05-19 사례의 D+20 = 2022-06-17). 2022-06-17까지 21개 일봉을 담을 수 있는 요청(끝 날짜 06-17~07-31)은
  // 저장본 내용과 관계없이 404로 고정한다. 다른 날짜 일봉을 대신 쓰지 않는지가 이 테스트의 확인 대상이다.
  await page.route(
    (url) => {
      const end = url.searchParams.get("end") ?? "";
      return url.pathname === "/api/v1/prices" && end >= "2022-06-17" && end <= "2022-07-31";
    },
    (route) => {
      const end = new URL(route.request().url()).searchParams.get("end");
      return route.fulfill({ status: 404, json: { code: "PRICE_DATA_NOT_FOUND", message: `${end}~${end} 기간에 거래일 데이터가 없습니다.` } });
    },
  );
  await page.goto("/service");
  await openAnalysis(page);
  await expect(
    page.getByRole("button", { name: "분석하기", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("분석 기준일", { exact: true }).fill("2022-06-18");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.getByText(/직전 거래일 2022-06-17 기준/)).toBeVisible();
  await expect(page.getByTestId("candle")).toHaveCount(0);
  await expect(page.getByTestId("volume-bar")).toHaveCount(0);
  await expect(page.getByTestId("price-line")).toHaveCount(1);
  await expect(page.getByText(/분석 기준일 이후 실제 관측:/)).toBeVisible();
  await page.getByLabel("분석 방식", { exact: true }).selectOption("summary");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  // 결과 제목은 방식 선택 목록과 같은 표시 이름을 쓴다(내부 키 summary를 노출하지 않음).
  await expect(page.locator(".result-caption")).toContainText("통계 요약");
  await expect(page.locator(".result-caption")).not.toContainText("summary");
});
test("controlled loading, 429 error and retry; empty cases; malformed API rejected", async ({
  page,
  request,
}) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const real = await (
    await request.get(`/api/v1/analysis/search?date=${health.date_end}`)
  ).json();
  let mode = "error";
  // 첫 오류 응답은 로딩 안내를 확인할 때까지 보류한다(첫 분석은 화면을 열자마자 시작되므로 클릭 대기 시간과 무관하게 로딩 상태를 관찰).
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/analysis/search?**", async (route) => {
    if (mode === "error") await held;
    await new Promise((resolve) => setTimeout(resolve, 350));
    await route.fulfill({
      status: mode === "error" ? 429 : 200,
      json:
        mode === "error"
          ? { message: "요청이 많습니다. 잠시 후 다시 시도해 주세요." }
          : mode === "empty"
            ? { ...real, cases: [] }
            : { ...real, risk: {} },
    });
  });
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByRole("status")).toContainText("찾고 있어요");
  release();
  await expect(page.getByRole("alert")).toContainText("요청이 많습니다");
  await expect(page.getByTestId("volatility")).toHaveCount(0);
  await expect(page.locator("footer")).toContainText("분석: 미제공");
  mode = "empty";
  await page.getByRole("button", { name: "다시 시도", exact: true }).click();
  await expect(page.getByText(/비교할 과거 사례가 없습니다/)).toBeVisible();
  await expect(page.locator("footer")).toContainText("분석: API");
  mode = "malformed";
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("응답 형식이 올바르지");
  await expect(page.locator("footer")).toContainText("분석: 미제공");
});
test("offline backend can use explicit snapshot; mobile has no page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/analysis/**", (route) =>
    route.fulfill({
      status: 503,
      json: { message: "AI 서버에 연결할 수 없습니다." },
    }),
  );
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByRole("alert")).toContainText(
    "AI 서버에 연결할 수 없습니다",
  );
  await expect(
    page.getByRole("button", { name: "분석하기", exact: true }),
  ).toBeDisabled();
  await expect(page.locator("footer")).toContainText("분석: 미제공");
  await page.getByRole("button", { name: "저장된 예시 보기" }).click();
  await expect(
    page.getByText("저장된 예시 분석", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("footer")).toContainText("분석: 저장본");
  await expect(page.getByTestId("volatility")).toBeVisible();
  await saveShot(page, { path: "test-results/mobile.png", fullPage: true });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "차트로 비교하기 →" }).click();
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("chart")).toHaveCount(2);
  expect(await cutDateTicks(page.locator(".split"))).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "단일 차트로", exact: false }).click();
  await expect(page.getByTestId("chart")).toHaveCount(1);
});

test('chart-local zoom follows the pointer, aligns volume and preserves analysis and page layout', async ({ page, request }) => {
  const snapshot = await currentSnapshot(request);
  let searches = 0;
  page.on('request', r => { if (r.url().includes('/analysis/search?')) searches++; });
  await page.goto('/service');
  const chart = page.getByTestId('chart').first();
  await expect(chart).toHaveAttribute('data-count', '120');
  await expect(page.locator('.source-label')).toHaveCount(0);
  const sidebar = await page.locator('.sidebar').boundingBox();
  const panel = await page.locator('.panel').boundingBox();
  const pricePlot = chart.locator('[data-zoom-plot="price"]');
  await hoverPlot(page, pricePlot, .75, .5);
  const scroll = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, -160);
  await expect(chart).toHaveAttribute('data-count', '74');
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
  const start = Number(await chart.getAttribute('data-start'));
  expect(Math.abs(start + .75 * 73 - .75 * 119)).toBeLessThanOrEqual(1);
  await expect(chart.getByTestId('volume-bar')).toHaveCount(74);
  const aligned = await chart.evaluate(node => {
    const bars = [...node.querySelectorAll('[data-testid="volume-bar"]')];
    return [...node.querySelectorAll('[data-testid="candle"]')].every((c, i) =>
      c.getAttribute('x') === bars[i].getAttribute('x') && c.getAttribute('width') === bars[i].getAttribute('width'));
  });
  expect(aligned).toBe(true);
  await hoverPlot(page, pricePlot, 0, .5);
  await expect(chart.getByTestId('quote-readout')).toHaveAttribute('data-date', snapshot.prices.slice(-120)[start].date);
  await expect(chart.getByTestId('crosshair-date')).toHaveText(snapshot.prices.slice(-120)[start].date);
  // Check the displayed 120-day average still includes history outside the visible slice.
  const ma = await pricePlot.locator('path[stroke="#ac6eef"]').getAttribute('d');
  const point = ma!.match(/^M[\d.]+ ([\d.]+)/)!;
  const ticks = (await pricePlot.locator(':scope > g > text').allTextContents()).map(Number);
  const inferred = ticks[0] - (Number(point[1]) - 24) / (365 - 54) * (ticks[0] - ticks[4]);
  const historyEnd = snapshot.prices.length - 120 + start;
  const expected = snapshot.prices.slice(historyEnd - 119, historyEnd + 1).reduce((sum: number, p: {close: number}) => sum + p.close, 0) / 120;
  expect(Math.abs(inferred - expected)).toBeLessThan(.02);
  await saveShot(page, { path: 'test-results/chart-zoom.png', fullPage: true });
  await chart.getByRole('button', { name: '차트 배율 초기화' }).click();
  await expect(chart).toHaveAttribute('data-count', '120');
  await page.getByRole('button', { name: '60거래일', exact: true }).click();
  await chart.getByRole('button', { name: '차트 확대', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '48');
  await page.getByRole('button', { name: '선', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '48');
  await page.getByRole('button', { name: '60거래일', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '60');
  await page.getByRole('button', { name: '캔들', exact: true }).click();
  await openAnalysis(page);
  await expect(page.locator('.case-strip button')).toHaveCount(5);
  await hideAfterWindow(page);
  const risks = await page.locator('.metrics').innerText();
  const requestsBefore = searches;
  await chart.getByRole('button', { name: '차트 확대', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '16');
  await hoverPlot(page, chart.locator('[data-zoom-plot="volume"]'), .5, .5);
  await page.mouse.wheel(0, 160);
  await expect(chart).toHaveAttribute('data-count', '20');
  expect(await page.locator('.metrics').innerText()).toBe(risks);
  expect(searches).toBe(requestsBefore);
  await page.locator('.case-strip button').first().click();
  await expect(page.getByTestId('chart')).toHaveCount(2);
  await chart.getByRole('button', { name: '차트 확대', exact: true }).click();
  await expect(chart.getByTestId('candle')).toHaveCount(16);
  await expect(chart.getByTestId('volume-bar')).toHaveCount(16);
  await expect(page.getByTestId('chart').nth(1)).toHaveAttribute('data-count', '20');
  for (const [selector, before] of [['.sidebar', sidebar], ['.panel', panel]] as const) {
    const after = await page.locator(selector).boundingBox();
    expect(after!.width).toBe(before!.width);
    expect(after!.x).toBe(before!.x);
  }
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 8; i++) {
    const button = chart.getByRole('button', { name: '차트 확대', exact: true });
    if (await button.isEnabled()) await button.click();
  }
  await expect(chart).toHaveAttribute('data-count', '5');
  await expect(chart.getByRole('button', { name: '차트 확대', exact: true })).toBeDisabled();
  await chart.getByRole('button', { name: '차트 축소', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '6');
  await chart.getByRole('button', { name: '차트 배율 초기화' }).click();
  await expect(chart).toHaveAttribute('data-count', '20');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('horizontal pan keeps candle and volume dates aligned and date ticks adapt to zoom', async ({ page, request }) => {
  const snapshot = await currentSnapshot(request);
  await page.goto('/service');
  const chart = page.getByTestId('chart').first();
  await expect(chart).toHaveAttribute('data-count', '120');
  // 월별 눈금은 표시 구간(마지막 120거래일)에 등장하는 달 그대로 — 데이터 갱신과 무관하게 계산한다.
  const monthTicks = [...new Set(snapshot.prices.slice(-120).map(p => p.date.slice(5, 7)))]
    .map(m => `${Number(m)}월`);
  expect(await chart.getByTestId('date-tick').allTextContents()).toEqual(monthTicks);
  expect(await cutDateTicks(chart)).toEqual([]);
  for (let i = 0; i < 5; i++) await chart.getByRole('button', { name: '차트 확대', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '40');
  const weeks = await chart.getByTestId('date-tick').allTextContents();
  expect(weeks.length).toBeGreaterThanOrEqual(7);
  expect(weeks.every(t => /^\d{1,2}\/\d{1,2}$/.test(t))).toBe(true);
  await saveShot(page, { path: 'test-results/weekly-axis.png', fullPage: true });
  const plot = chart.locator('[data-zoom-plot="price"]');
  const before = Number(await chart.getAttribute('data-start'));
  await hoverPlot(page, plot, .5, .5);
  const scroll = await page.evaluate(() => window.scrollY);
  const originalX = Number(await chart.getByTestId('candle').first().getAttribute('x'));
  const originalPosition = Number(await chart.getAttribute('data-position'));
  await page.mouse.wheel(2, 0);
  await expect.poll(async () => Number(await chart.getAttribute('data-position'))).toBeGreaterThan(originalPosition);
  const tinyStep = Number(await chart.getAttribute('data-position')) - originalPosition;
  expect(tinyStep).toBeLessThan(1);
  expect(Number(await chart.getByTestId('candle').first().getAttribute('x'))).toBeLessThan(originalX);
  expect(await chart.getByTestId('volume-bar').first().getAttribute('x')).toBe(await chart.getByTestId('candle').first().getAttribute('x'));
  await page.mouse.wheel(150, 0);
  await expect.poll(async () => Number(await chart.getAttribute('data-start'))).toBeGreaterThan(before);
  await expect(chart).toHaveAttribute('data-count', '40');
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  await page.mouse.wheel(-150, 0);
  await expect.poll(async () => Number(await chart.getAttribute('data-start'))).toBeLessThanOrEqual(before + 1);
  await expect(page.getByRole('slider')).toHaveCount(0);
  const navigation = page.getByRole('region', { name: '현재 차트 탐색', exact: true });
  await navigation.focus();
  await navigation.press('Home');
  await expect(chart).toHaveAttribute('data-start', '0');
  await hoverPlot(page, plot, .5, .5);
  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, 150);
  await page.keyboard.up('Shift');
  await expect.poll(async () => Number(await chart.getAttribute('data-start'))).toBeGreaterThan(0);
  await navigation.focus();
  await navigation.press('End');
  await expect(chart).toHaveAttribute('data-start', '80');
  await hoverPlot(page, plot, .5, .5);
  const dragFrom = await chart.getAttribute('data-start');
  await page.mouse.down();
  const box = await plot.boundingBox();
  await page.mouse.move(box!.x + box!.width * .7, box!.y + box!.height * .5, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Number(await chart.getAttribute('data-start'))).toBeLessThan(Number(dragFrom));
  const start = Number(await chart.getAttribute('data-start'));
  await hoverPlot(page, plot, 0, .5);
  const date = snapshot.prices.slice(-120)[start].date;
  await expect(chart.getByTestId('crosshair-date')).toHaveText(date);
  await expect(chart.getByTestId('quote-readout')).toHaveAttribute('data-date', date);
  expect(await chart.getByTestId('volume-bar').count()).toBe(await chart.getByTestId('candle').count());
  const volume = chart.locator('[data-zoom-plot="volume"]');
  await hoverPlot(page, volume, .5, .5);
  await page.mouse.down();
  const vbox = await volume.boundingBox();
  await page.mouse.move(vbox!.x + vbox!.width * .25, vbox!.y + vbox!.height * .5, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Number(await chart.getAttribute('data-start'))).toBeGreaterThan(start);
  for (let i = 0; i < 5; i++) await chart.getByRole('button', { name: '차트 확대', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '14');
  await expect(chart.getByTestId('date-tick')).toHaveCount(14);
  await navigation.focus();
  await navigation.press('End');
  await expect(chart).toHaveAttribute('data-start', '106');
  const [lastMonth, lastDay] = snapshot.dataDate.slice(5).split('-').map(Number);
  expect(await chart.getByTestId('date-tick').last().textContent()).toBe(`${lastMonth}/${lastDay}`);
  await saveShot(page, { path: 'test-results/daily-axis.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(chart.getByTestId('date-tick')).toHaveCount(14);
  await navigation.focus();
  await navigation.press('ArrowLeft');
  await expect(chart).toHaveAttribute('data-start', '105');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await saveShot(page, { path: 'test-results/mobile-daily-axis.png', fullPage: true });
});

test('zoom animates intermediate scales, cancels on period changes and respects reduced motion', async ({ page, request }) => {
  await currentSnapshot(request);
  await page.goto('/service');
  const chart = page.getByTestId('chart').first();
  await expect(chart).toHaveAttribute('data-count', '120');
  for (const [label, from, to] of [['차트 확대', 120, 96], ['차트 축소', 96, 120]] as const) {
    const frames = await chart.evaluate(async (node, label) => {
      const samples: { count: number; width: number; aligned: boolean }[] = [];
      (node.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement).click();
      const began = performance.now();
      while (performance.now() - began < 300) {
        await new Promise(requestAnimationFrame);
        const candle = node.querySelector('[data-testid="candle"]')!;
        const volume = node.querySelector('[data-testid="volume-bar"]')!;
        samples.push({ count: Number(node.getAttribute('data-count')), width: Number(candle.getAttribute('width')),
          aligned: candle.getAttribute('x') === volume.getAttribute('x') && candle.getAttribute('width') === volume.getAttribute('width') });
      }
      return samples;
    }, label);
    expect(frames.some(f => !Number.isInteger(f.count))).toBe(true);
    expect(new Set(frames.map(f => f.width)).size).toBeGreaterThan(3);
    expect(frames.filter(f => !f.aligned || f.count < Math.min(from, to) || f.count > Math.max(from, to))).toEqual([]);
    for (let i = 1; i < frames.length; i++) expect((frames[i].count - frames[i - 1].count) * Math.sign(to - from)).toBeGreaterThanOrEqual(0);
    await expect(chart).toHaveAttribute('data-count', String(to));
  }
  await chart.getByRole('button', { name: '차트 확대', exact: true }).click();
  await page.getByRole('button', { name: '20거래일', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '20');
  // A cancelled callback must not restore the previous 120-day viewport.
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 250)));
  await expect(chart).toHaveAttribute('data-count', '20');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await chart.getByRole('button', { name: '차트 확대', exact: true }).click();
  await expect(chart).toHaveAttribute('data-count', '16');
  await chart.getByRole('button', { name: '차트 배율 초기화' }).click();
  await expect(chart).toHaveAttribute('data-count', '20');
});

test('selecting a similar case scrolls to the comparison charts instead of the page header', async ({ page }) => {
  await page.goto('/service');
  await openAnalysis(page);
  const strip = page.locator('.case-strip');
  await expect(strip.locator('button')).toHaveCount(5);
  const beforeHover = await page.evaluate(() => scrollY);
  await strip.locator('button').first().hover();
  expect(await page.evaluate(() => scrollY)).toBe(beforeHover);
  await strip.locator('button').first().click();
  await expect(page.getByTestId('chart')).toHaveCount(2);
  async function expectAligned() {
    await expect.poll(async () => strip.evaluate(node => {
      const box = node.getBoundingClientRect();
      const maximumScroll = document.documentElement.scrollHeight - innerHeight;
      const expected = Math.min(maximumScroll, Math.max(0, box.top + scrollY - 16));
      return Math.abs(scrollY - expected);
    })).toBeLessThan(2);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    expect((await page.locator('.split').boundingBox())!.y).toBeGreaterThan(0);
  }
  await expectAligned();
  for (const volume of await page.locator('.split [data-zoom-plot="volume"]').all()) {
    const box = (await volume.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }
  await saveShot(page, { path: 'test-results/comparison-scroll.png' });
  await page.keyboard.press('Escape');
  await page.locator('tbody .date-button').first().click();
  await expect(page.getByTestId('chart')).toHaveCount(2);
  await expectAligned();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await strip.locator('button').nth(1).focus();
  await strip.locator('button').nth(1).press('Enter');
  await expect(page.getByTestId('chart')).toHaveCount(2);
  await expectAligned();
  const firstChart = (await page.locator('.split').boundingBox())!;
  expect(firstChart.y).toBeLessThan(150);
});

// ── E06: 분석 근거 시각화 ─────────────────────────────────────────
const score = (v: number) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(3)}`;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const noPageOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("E06 live evidence: market state, crash basis, score breakdown and indicator comparison", async ({
  page,
  request,
}) => {
  await currentSnapshot(request);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const live = await (
    await request.get(
      `/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`,
    )
  ).json();
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.locator(".result-caption")).toContainText("하이브리드");
  await expect(page.getByTestId("market-vix")).toContainText(live.query.vix.toFixed(1));
  await expect(page.getByTestId("market-rv20")).toContainText(pct(live.query.realized_vol_20d));
  await expect(page.getByTestId("market-rv20")).toContainText("연율화");
  // 기존 Top 5 표는 그대로 5행이다(펼침 영역은 닫혀 있으면 행을 그리지 않음).
  await expect(page.locator("tbody tr")).toHaveCount(live.cases.length);

  const basis = page.getByTestId("crash-basis");
  await expect(basis.getByTestId("crash-harx")).toBeHidden();
  await basis.locator("summary").click();
  // 급락 기준(모든 종목 공통 이후 20거래일 최대낙폭 5%)을 산출 근거에서 확인할 수 있다.
  await expect(basis.getByTestId("crash-definition")).toHaveText("이후 20거래일 최대낙폭 5% 이상");
  await expect(basis.getByTestId("crash-model")).toHaveText(live.risk.crash_prob_model);
  await expect(basis.getByTestId("crash-harx")).toHaveText(pct(live.risk.crash_prob_harx));
  await expect(basis.getByTestId("crash-cases")).toContainText(pct(live.risk.crash_prob_cases));
  await expect(page.getByText("결합 비중", { exact: true })).toBeVisible();

  const details = page.getByTestId("similarity-details");
  await details.locator("summary").click();
  await expect(details.getByTestId("score-stats")).toHaveCount(live.cases.length);
  for (const [i, c] of live.cases.entries()) {
    await expect(details.getByTestId("score-stats").nth(i)).toHaveText(score(c.explain.similarity_stats));
    await expect(details.getByTestId("score-pattern").nth(i)).toHaveText(score(c.explain.similarity_pattern));
  }
  await expect(details).toContainText("통계 요약 B2 · 반영");
  await expect(details).toContainText("CNN 패턴 E7 · 반영");
  await expect(details).toContainText(live.method_desc);
  await saveShot(page, { path: "test-results/e06-analysis-1600.png", fullPage: true });

  // Top 5 클릭 → 분할 비교 아래에 선택한 사례의 근거와 지표 비교
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("chart")).toHaveCount(2);
  await expect(page.getByTestId("selected-scores")).toContainText(score(live.cases[0].similarity));
  const features = live.cases[0].explain.features as { diff_sd: number | null }[];
  await expect(page.getByTestId("feature-row")).toHaveCount(features.length);
  expect(await page.getByTestId("feature-grade").allTextContents()).toEqual(
    features.map((f) =>
      f.diff_sd === null ? "판단 불가" : f.diff_sd < 0.5 ? "비슷" : f.diff_sd > 1 ? "다름" : "중간",
    ),
  );
  await saveShot(page, { path: "test-results/e06-split-1600.png", fullPage: true });
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("chart")).toHaveCount(1);
  await expect(page.getByTestId("feature-row")).toHaveCount(0);

  // 다른 분석 방식: 표시 이름과 점수 역할이 바뀐다
  await page.getByLabel("분석 방식", { exact: true }).selectOption("e7_cnn");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".result-caption")).toContainText("CNN 패턴");
  await expect(page.locator(".result-caption")).not.toContainText("e7_cnn");
  await page.getByTestId("similarity-details").locator("summary").click();
  await expect(page.getByTestId("similarity-details")).toContainText("통계 요약 B2 · 참고");
  await expect(page.getByTestId("similarity-details")).toContainText("CNN 패턴 E7 · 반영");
  expect(errors).toEqual([]);
});

test("E06 edge cases: no HAR-X, zero base rate, two cases, negative cosine, missing explain/VIX and null diff_sd; responsive", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const real = await (
    await request.get(
      `/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`,
    )
  ).json();
  const [first, second] = real.cases;
  const edited = {
    ...real,
    query: { ...real.query, vix: undefined },
    cases: [
      {
        ...first,
        explain: {
          ...first.explain,
          similarity_pattern: -0.25,
          features: first.explain.features.map((f: object, i: number) =>
            i === 0 ? { ...f, diff_sd: null } : f,
          ),
        },
      },
      { ...second, explain: undefined },
    ],
    risk: {
      ...real.risk,
      crash_prob_harx: null,
      crash_prob: real.risk.crash_prob_cases,
      crash_prob_base_rate: 0,
    },
  };
  await page.route("**/api/v1/analysis/search?**", (route) => route.fulfill({ json: edited }));
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.locator(".case-strip button")).toHaveCount(2);
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.getByTestId("market-vix")).toContainText("미제공");
  await expect(page.getByTestId("market-rv20")).toContainText(pct(real.query.realized_vol_20d));
  await expect(page.getByText("비교 기준 0.0%", { exact: false })).toBeVisible();

  const basis = page.getByTestId("crash-basis");
  await basis.locator("summary").click();
  await expect(basis.getByTestId("crash-model")).toHaveText("유사 사례 추정만 사용");
  await expect(basis.getByTestId("crash-harx")).toHaveText("미제공");
  await expect(basis.getByTestId("crash-cases-only")).toContainText(real.risk.crash_prob_model);

  const details = page.getByTestId("similarity-details");
  await details.locator("summary").click();
  await expect(details.getByTestId("score-pattern").first()).toHaveText("−0.250");
  await expect(details.locator('.score-bar[data-sign="negative"]')).toHaveCount(1);
  await expect(details.getByTestId("score-stats").nth(1)).toHaveText("—");
  await expect(details.getByTestId("score-pattern").nth(1)).toHaveText("—");

  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await noPageOverflow(page), `analysis ${width}px`).toBe(true);
  }
  await saveShot(page, { path: "test-results/e06-analysis-390.png", fullPage: true });

  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("feature-grade").first()).toHaveText("판단 불가");
  await expect(page.getByTestId("selected-scores")).toContainText("−0.250");
  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await noPageOverflow(page), `split ${width}px`).toBe(true);
  }
  await saveShot(page, { path: "test-results/e06-split-390.png", fullPage: true });
  await page.locator(".case-strip button").nth(1).click();
  await expect(page.getByTestId("feature-empty")).toBeVisible();
  await expect(page.getByTestId("selected-scores")).toContainText("—");
  expect(errors).toEqual([]);
});
