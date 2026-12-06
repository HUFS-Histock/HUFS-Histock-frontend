import { test, expect } from "@playwright/test";
import type { Page, Route } from "@playwright/test";
import { alignSearchPaths, drawdown, weekdaysAfter } from "./support/alignPaths";
import type { SearchBody } from "./support/alignPaths";

/**
 * Phase 13-C: 기준일(D0) 이후 20거래일 표시 E2E.
 * 분석은 실행 중인 백엔드·AI의 실제 응답(path_after 포함)을 쓰고, 시세는 이 파일이 만드는 합성 일봉(실제 아님)이다.
 * 합성 시세와 맞추려고 상대 흐름·이후 흐름을 합성 값으로 바꾼다(alignSearchPaths). 거래일은 합성 달력(평일)이다.
 */
const DAY = 86400000;
type Candle = { date: string; open: number; high: number; low: number; close: number; volume: number };
function candle(date: string): Candle {
  const t = (Date.parse(date) - Date.parse("2005-01-03")) / DAY;
  const close = Math.round((300 + 60 * Math.sin(t / 45) + t * 0.02) * 100) / 100;
  const open = Math.round(close * (t % 2 ? 0.996 : 1.004) * 100) / 100;
  return { date, open, high: Math.round(Math.max(open, close) * 1.005 * 100) / 100, low: Math.round(Math.min(open, close) * 0.995 * 100) / 100, close, volume: 50_000_000 + (t % 97) * 100_000 };
}
function candles(end: string, lookback: number): Candle[] {
  const dates: string[] = [];
  for (let t = Date.parse(end); dates.length < lookback + 1; t -= DAY) {
    const day = new Date(t).getUTCDay();
    if (day !== 0 && day !== 6) dates.unshift(new Date(t).toISOString().slice(0, 10));
  }
  return dates.map(candle);
}
type Options = { mutate?: (body: SearchBody) => void; disabled?: boolean };
async function route(page: Page, options: Options = {}) {
  await alignSearchPaths(page, (end) => candles(end, 19).map((c) => c.close), (d) => candle(d).close, options.mutate);
  const calls: string[] = [];
  await page.route("**/api/v1/prices?**", (r: Route) => {
    const p = new URL(r.request().url()).searchParams;
    const end = p.get("end")!, lookback = Number(p.get("lookback") ?? 0);
    calls.push(`${end}|${lookback}`);
    if (options.disabled)
      return r.fulfill({ status: 503, json: { code: "PRICE_PROVIDER_DISABLED", message: "이 환경에서는 시세를 제공하지 않습니다." } });
    return r.fulfill({ json: {
      symbol: "SPY", currency: "USD", interval: "1day", source: "synthetic-test", sourceName: "합성 테스트 시세(실제 아님)",
      adjustment: "split_dividend", adjustmentNote: "E2E 합성 데이터", dataDate: end, start: end, end, lookback,
      fetchedAt: "2026-11-30T03:00:00Z", stale: false, candles: candles(end, lookback),
    } });
  });
  return calls;
}
async function openAnalysis(page: Page) {
  await page.getByRole("button", { name: /보조지표/ }).first().click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
  await expect(page.locator(".case-strip button")).toHaveCount(5);
}
async function analyze(page: Page, date: string) {
  await page.getByLabel("분석 기준일", { exact: true }).fill(date);
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".ohlc time")).toHaveText(date);
}
const percent = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}${Math.abs(v * 100).toFixed(1)}%`;
function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}

test("latest date: the current market's D+1~D+20 stay empty as unobserved; Top 5 after flows compare real past results", async ({ page, request }) => {
  const errors = collectErrors(page);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const latest = await (await request.get(`/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`)).json();
  expect(latest.query.path_after).toEqual({ dates: [], spy_cum_return: [], observed: 0, horizon: 20 });
  await route(page);
  await page.goto("/service");
  await openAnalysis(page);
  const chart = page.getByTestId("chart");
  // 입력 20거래일 + 이후 20칸. 현재 쪽 이후 칸은 관측 전(일봉·선 없음)
  await expect(chart).toHaveAttribute("data-total", "40");
  await expect(chart.getByTestId("candle")).toHaveCount(20);
  await expect(chart.getByTestId("after-candle")).toHaveCount(0);
  await expect(chart.getByTestId("after-zone")).toHaveAttribute("data-observed", "0");
  await expect(chart.getByTestId("after-unobserved")).toContainText("관측 전");
  await expect(chart.getByTestId("d0-divider")).toHaveCount(1);
  await expect(page.getByTestId("quote-readout")).toHaveAttribute("data-date", health.date_end);
  // Top 5 이후 흐름: 사례별 선·범례, 최종 수익률·최대낙폭은 분석 응답 값
  const flows = page.getByTestId("after-flows");
  await expect(flows.getByTestId("after-flow-line")).toHaveCount(5);
  const toggles = flows.getByTestId("after-flow-toggle");
  await expect(toggles).toHaveCount(5);
  await expect(flows).toContainText(`이웃 ${latest.risk.n_neighbors}개로 따로 계산`);
  // 사례 토글: 끄면 그 선만 사라지고 다른 선의 색은 그대로
  const second = await flows.locator(`[data-testid="after-flow-line"][data-date="${latest.cases[2].date}"]`).getAttribute("stroke");
  await toggles.nth(0).click();
  await expect(toggles.nth(0)).toHaveAttribute("aria-pressed", "false");
  await expect(flows.getByTestId("after-flow-line")).toHaveCount(4);
  await expect(flows.locator(`[data-testid="after-flow-line"][data-date="${latest.cases[2].date}"]`)).toHaveAttribute("stroke", second!);
  await toggles.nth(0).press("Enter");
  await expect(flows.getByTestId("after-flow-line")).toHaveCount(5);
  // 중앙값은 선택 표시이며 예측·신뢰구간이 아니라고 밝힌다
  await expect(flows.getByTestId("after-flows-median")).toHaveCount(0);
  await flows.getByTestId("after-median-toggle").click();
  await expect(flows.getByTestId("after-flows-median")).toHaveCount(1);
  await expect(flows).toContainText("미래 예측이나 신뢰구간이 아닙니다");
  // 키보드로 거래일 이동
  await flows.locator("svg").focus();
  await page.keyboard.press("Home");
  await expect(flows.getByTestId("after-flows-readout")).toContainText("D+0");
  await page.keyboard.press("ArrowRight");
  await expect(flows.getByTestId("after-flows-readout")).toContainText("D+1");
  // 이후 구간 표시 끄기: 기존 20거래일 화면으로
  const toggle = page.getByTestId("after-toggle");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(chart).toHaveAttribute("data-total", "20");
  await expect(page.getByTestId("after-zone")).toHaveCount(0);
  await expect(page.getByTestId("after-flows")).toHaveCount(0);
  await toggle.click();
  await expect(chart).toHaveAttribute("data-total", "40");
  expect(errors).toEqual([]);
});

test("Top 5 hover continues each past line through D0 without rebasing; click shows the past after-window as candles", async ({ page, request }) => {
  const errors = collectErrors(page);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const latest = await (await request.get(`/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`)).json();
  const calls = await route(page);
  await page.goto("/service");
  await openAnalysis(page);
  const buttons = page.locator(".case-strip button");
  for (let i = 0; i < 5; i++) {
    const c = latest.cases[i];
    await buttons.nth(i).hover();
    await expect(page.getByTestId("comparison-line")).toHaveCount(1);
    await expect(page.getByTestId("comparison-after-line")).toHaveCount(1);
    // D0에서 끊기지 않음: 입력 구간 선의 마지막 점 = 이후 선의 첫 점
    const [base, after] = await Promise.all([
      page.getByTestId("comparison-line").getAttribute("d"),
      page.getByTestId("comparison-after-line").getAttribute("d"),
    ]);
    const points = (d: string) => d.split(/[ML]/).map((s) => s.trim()).filter(Boolean);
    const lastBase = points(base!).at(-1);
    const firstAfter = points(after!)[0];
    expect(firstAfter).toBe(lastBase);
    await expect(page.locator(".chart-readout").first()).toContainText("D0 이후는 D0 종가 대비");
    await buttons.nth(i).press("Enter");
    const [past, current] = [page.locator(".split section").nth(0), page.locator(".split section").nth(1)];
    await expect(past.getByTestId("candle")).toHaveCount(20);
    await expect(past.getByTestId("after-candle")).toHaveCount(20);
    await expect(past.getByTestId("after-volume-bar")).toHaveCount(20);
    await expect(past.getByTestId("after-zone")).toHaveAttribute("data-observed", "20");
    await expect(past.getByTestId("after-unobserved")).toHaveCount(0);
    await expect(past.getByTestId("quote-readout")).toHaveAttribute("data-date", c.date);
    await expect(current.getByTestId("after-candle")).toHaveCount(0);
    await expect(current.getByTestId("after-unobserved")).toContainText("관측 전");
    await expect(page.getByTestId("after-explain")).toContainText("아직 관측 전이라 비워 둡니다");
    // 표시된 이후 20거래일 수익률 = 합성 이후 흐름의 마지막 값(차트의 D+20 종가 ÷ D0 종가 − 1)
    const d20 = weekdaysAfter(c.date, 20)[19];
    await expect(page.locator(".selected-outcome")).toContainText(percent(candle(d20).close / candle(c.date).close - 1));
    // 분할 화면의 Top 5 흐름에서 선택한 사례를 강조
    await expect(page.getByTestId("after-flows").locator(`[data-testid="after-flow-line"][data-date="${c.date}"]`)).toHaveAttribute("stroke-width", "3.2");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("chart")).toHaveCount(1);
  }
  // 같은 구간은 한 번만: 호버·선택을 반복해도 시세 요청이 늘지 않는다
  const count = calls.length;
  await buttons.nth(0).hover();
  await buttons.nth(0).click();
  await page.keyboard.press("Escape");
  expect(calls.length).toBe(count);
  expect(new Set(calls).size).toBe(calls.length);
  await expect(page.getByTestId("price-source")).toHaveAttribute("title", /이후 구간 대조: \d+개 중 \d+개 일치/);
  expect(errors).toEqual([]);
});

test("a past analysis date shows its observed after-window; a partially observed date stops at the last observed day", async ({ page, request }) => {
  const errors = collectErrors(page);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const calls = await route(page);
  await page.goto("/service");
  await openAnalysis(page);
  await analyze(page, "2020-03-16");
  const chart = page.getByTestId("chart");
  await expect(chart.getByTestId("after-zone")).toHaveAttribute("data-observed", "20");
  await expect(chart.getByTestId("after-candle")).toHaveCount(20);
  await expect(chart.getByTestId("after-unobserved")).toHaveCount(0);
  await expect(chart.getByTestId("after-zone")).toContainText("실제 결과(관측 완료)");
  // 질의일 이후 구간은 D0~D+20 한 번(lookback 20)만 요청한다
  const d20 = weekdaysAfter("2020-03-16", 20)[19];
  expect(calls.filter((c) => c === `${d20}|20`)).toHaveLength(1);
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("after-explain")).toContainText("이미 관측된 실제 결과입니다");
  await page.keyboard.press("Escape");

  // 부분 관측: 데이터 마지막 날보다 몇 거래일 앞의 날짜
  const near = new Date(Date.parse(health.date_end) - 7 * DAY).toISOString().slice(0, 10);
  const raw = await (await request.get(`/api/v1/analysis/search?date=${near}&cases=5&method=hybrid&explain=true`)).json();
  const n = raw.query.path_after.observed;
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(20);
  expect(raw.query.path_after.dates.at(-1)).toBe(health.date_end);
  expect(raw.actual).toBeNull();
  await analyze(page, raw.query.date);
  await expect(chart.getByTestId("after-zone")).toHaveAttribute("data-observed", String(n));
  await expect(chart.getByTestId("after-candle")).toHaveCount(n);
  await expect(chart.getByTestId("after-unobserved")).toContainText("미확정");
  await expect(chart.getByTestId("after-zone")).toContainText(`이후 ${n}/20거래일 관측`);
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("after-explain")).toContainText(`이후 ${n}거래일만 관측됐어요`);
  expect(errors).toEqual([]);
});

test("price mismatch, price API off and an AI outcome mismatch fall back without changing data", async ({ page, request }) => {
  const errors = collectErrors(page);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const latest = await (await request.get(`/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`)).json();
  const [first, second] = latest.cases.map((c: { date: string }) => c.date);
  // 1) 첫 사례: 시세와 AI 이후 흐름이 0.5%p 다름 → 일봉 대신 AI 누적 수익률 선. 2) 둘째 사례: AI 흐름 ≠ AI 20거래일 결과 → 흐름 미표시
  await route(page, {
    mutate: (body) => {
      const a = body.cases.find((c) => c.date === first)!.explain!.path_after!;
      a.spy_cum_return = a.spy_cum_return.map((r) => r + 0.005);
      const c0 = body.cases.find((c) => c.date === first)!;
      c0.fwd_return_20d = a.spy_cum_return.at(-1)!;            // AI 자체는 맞게(흐름 = 결과값), 시세와만 다르게
      c0.fwd_max_drawdown_20d = drawdown(a.spy_cum_return);
      const b = body.cases.find((c) => c.date === second)!;
      b.fwd_return_20d = (b.fwd_return_20d ?? 0) + 0.01;
    },
  });
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByTestId("price-notice")).toContainText(`${first} 이후 구간은 가격·거래량 대신 분석 데이터의 누적 수익률로 표시해요`);
  await expect(page.getByTestId("price-notice")).toContainText(`${second} 이후 흐름은 그리지 않고 수익률·최대낙폭 숫자만 표시해요`);
  await expect(page.getByTestId("price-source")).toHaveAttribute("title", /이후 구간 대조: \d+개 중 \d+개 일치/);
  await page.locator(".case-strip button").nth(0).click();
  const past = page.locator(".split section").nth(0);
  await expect(past.getByTestId("candle")).toHaveCount(20);          // 입력 구간은 그대로 맞음
  await expect(past.getByTestId("after-candle")).toHaveCount(0);
  await expect(past.getByTestId("after-line")).toHaveCount(1);
  await page.keyboard.press("Escape");
  const flows = page.getByTestId("after-flows");
  await expect(flows.getByTestId("after-flow-line")).toHaveCount(4);
  await expect(flows.getByTestId("after-flow-toggle").nth(1)).toBeDisabled();
  await expect(flows.getByTestId("after-flow-toggle").nth(1)).toContainText("흐름 미표시");
  expect(errors).toEqual([]);
});

test("with prices off (production) the after-window uses the AI cumulative path; old AI responses keep the 20-day view", async ({ page }) => {
  const errors = collectErrors(page);
  const calls = await route(page, { disabled: true });
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByTestId("price-source")).toHaveAttribute("data-status", "unavailable");
  // 시세가 꺼져 있으면 현재 기준일(lookback 239) 요청뿐, 사례·이후 구간 요청은 보내지 않는다
  expect(calls.length).toBeGreaterThan(0);
  expect(calls.every((c) => c.endsWith("|239"))).toBe(true);
  await page.locator(".case-strip button").nth(0).hover();
  await expect(page.getByTestId("comparison-after-line")).toHaveCount(1);
  // 시세가 없으면 기준 문구(시작 종가 = 100 …)는 한 번만, 과거 사례 범례는 따로 표시
  const readouts = page.getByTestId("chart").first().locator(".chart-readout");
  await expect(readouts.filter({ hasText: "시작 종가 = 100" })).toHaveCount(1);
  await expect(readouts.locator(".past")).toContainText("이후 20거래일 실제 결과");
  await page.locator(".case-strip button").nth(0).click();
  const past = page.locator(".split section").nth(0);
  await expect(past.getByTestId("after-candle")).toHaveCount(0);
  await expect(past.getByTestId("after-line")).toHaveCount(1);
  await expect(past.getByTestId("after-zone")).toHaveAttribute("data-observed", "20");
  await expect(page.getByTestId("after-flows").getByTestId("after-flow-line")).toHaveCount(5);
  await page.keyboard.press("Escape");

  // 이전 AI(path_after 없음): 토글·이후 구역·흐름 비교 없이 기존 20거래일 화면
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route("**/api/v1/analysis/search?**", async (r) => {
    const response = await r.fetch();
    const body = await response.json();
    delete body.query.path_after;
    for (const c of body.cases) delete c.explain?.path_after;
    await r.fulfill({ response, json: body });
  });
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByTestId("chart")).toHaveAttribute("data-total", "20");
  await expect(page.getByTestId("after-toggle")).toHaveCount(0);
  await expect(page.getByTestId("after-zone")).toHaveCount(0);
  await expect(page.getByTestId("after-flows")).toHaveCount(0);
  // 이전 AI에서도 시세가 없을 때 기준 문구는 한 번만, 과거 사례 범례에는 이후 구간 문구가 없다
  await page.locator(".case-strip button").nth(0).hover();
  await expect(page.getByTestId("comparison-line")).toHaveCount(1);
  await expect(readouts.filter({ hasText: "시작 종가 = 100" })).toHaveCount(1);
  await expect(readouts.locator(".past")).toBeVisible();
  await expect(readouts.locator(".past")).not.toContainText("이후 20거래일");
  expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
});

test("zoom and pan over the after-window keep candles, volume and the D0 divider aligned", async ({ page, request }) => {
  const errors = collectErrors(page);
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const latest = await (await request.get(`/api/v1/analysis/search?date=${health.date_end}&cases=5&method=hybrid&explain=true`)).json();
  const caseDate: string = latest.cases[0].date;
  const calls = await route(page);
  await page.goto("/service");
  await openAnalysis(page);
  await page.locator(".case-strip button").first().click();
  const past = page.getByTestId("chart").first();
  await expect(past).toHaveAttribute("data-total", "40");
  await expect(past.getByTestId("after-candle")).toHaveCount(20);
  const requests = calls.length;
  const aligned = () => past.evaluate((node) => {
    const same = (a: string, b: string) => {
      const p = [...node.querySelectorAll(`[data-testid="${a}"]`)], v = [...node.querySelectorAll(`[data-testid="${b}"]`)];
      return p.length === v.length && p.every((c, i) => c.getAttribute("x") === v[i].getAttribute("x") && c.getAttribute("width") === v[i].getAttribute("width"));
    };
    const x = (id: string) => node.querySelector(`[data-testid="${id}"]`)?.getAttribute("d")?.match(/^M([\d.]+)/)?.[1];
    return { bars: same("candle", "volume-bar"), after: same("after-candle", "after-volume-bar"), divider: x("d0-divider") === x("d0-divider-volume") };
  });
  expect(await aligned()).toEqual({ bars: true, after: true, divider: true });
  // 확대: 40칸 중 32칸. 일봉·거래량·D0 구분선이 같은 좌표를 쓴다.
  await past.getByRole("button", { name: "차트 확대", exact: true }).click();
  await expect(past).toHaveAttribute("data-count", "32");
  expect(await aligned()).toEqual({ bars: true, after: true, divider: true });
  // 이동: 끝(End)으로 옮기면 D+20이 오른쪽 끝. 마지막 칸의 날짜는 사례의 D+20 거래일이다.
  await past.focus();
  await page.keyboard.press("End");
  await expect(past).toHaveAttribute("data-start", "8");
  expect(await aligned()).toEqual({ bars: true, after: true, divider: true });
  const d20 = weekdaysAfter(caseDate, 20)[19];
  const plot = past.locator('[data-zoom-plot="price"]');
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + box.width - 80, box.y + box.height / 2);
  await expect(past.getByTestId("quote-readout")).toHaveAttribute("data-date", d20);
  await page.keyboard.press("Home");
  await expect(past).toHaveAttribute("data-start", "0");
  await past.getByRole("button", { name: "차트 배율 초기화" }).click();
  await expect(past).toHaveAttribute("data-count", "40");
  // 현재 쪽의 관측 전 칸을 가리키면 값 대신 '관측 전'
  const current = page.getByTestId("chart").nth(1);
  const currentPlot = current.locator('[data-zoom-plot="price"]');
  const currentBox = (await currentPlot.boundingBox())!;
  await page.mouse.move(currentBox.x + currentBox.width - 80, currentBox.y + currentBox.height / 2);
  await expect(current.locator(".chart-readout")).toContainText("관측 전");
  // 확대·이동·가리키기는 시세를 다시 받지 않는다.
  expect(calls.length).toBe(requests);
  expect(errors).toEqual([]);
});

test("390px: compare, split and Top 5 after flows fit without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await route(page);
  await page.goto("/service");
  await openAnalysis(page);
  await expect(page.getByTestId("after-flows")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator(".case-strip button").first().click();
  await expect(page.locator(".split section").nth(0).getByTestId("after-candle")).toHaveCount(20);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
