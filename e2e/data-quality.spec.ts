import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * Phase 12-B: 홈의 최신 AI 분석(분석 화면과 같은 결과·같은 캐시)과 데이터 신뢰성 표시.
 * 실제 백엔드·AI 응답을 쓰고, 갱신 보류·정상 게시 지연·요청 실패·다른 서버 설정 같은 상태만 route로 흉내 낸다.
 * route로 바꾼 값은 화면 상태 확인용 합성 값이며 실제 분석 수치가 아니다.
 */
type Kind = "health" | "methods" | "search";
function track(page: Page) {
  const counts: Record<Kind, number> = { health: 0, methods: 0, search: 0 };
  const searches: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname.endsWith("/analysis/health")) counts.health++;
    else if (url.pathname.endsWith("/analysis/methods")) counts.methods++;
    else if (url.pathname.endsWith("/analysis/search")) {
      counts.search++;
      searches.push(`${url.searchParams.get("date")}|${url.searchParams.get("method")}`);
    }
  });
  return { counts, searches, snapshot: () => ({ ...counts }) };
}
const pct = (v: number | null, signed = false) =>
  v === null ? "—" : `${v < 0 ? "−" : signed && v > 0 ? "+" : ""}${Math.abs(v * 100).toFixed(1)}%`;
/** 하루 전 평일(합성 관측일용). */
function previousWeekday(date: string): string {
  let t = Date.parse(date);
  do t -= 86400000;
  while ([0, 6].includes(new Date(t).getUTCDay()));
  return new Date(t).toISOString().slice(0, 10);
}
async function homeLoaded(page: Page) {
  await expect(page.getByTestId("home-top-date")).not.toHaveText("—");
}
async function openAnalysis(page: Page) {
  await page.getByRole("button", { name: /보조지표/ }).first().click();
  await page.getByRole("button", { name: "차트에 AI 분석 추가" }).click();
  await expect(page.locator(".result-caption")).toBeVisible();
}
/** 실제 health 응답에서 일부만 바꿔 돌려준다. */
async function routeHealth(page: Page, change: (h: Record<string, unknown>) => Record<string, unknown>) {
  await page.route("**/api/v1/analysis/health", async (route) => route.fulfill({ json: change(await (await route.fetch()).json()) }));
}

test("home shows the server's latest analysis, the service opens with the same date and method, and nothing is requested twice", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const methods = await (await request.get("/api/v1/analysis/methods")).json();
  const live = await (await request.get(`/api/v1/analysis/search?date=${health.date_end}&method=${methods.default}&cases=5&explain=true`)).json();
  const t = track(page);
  await page.goto("/");
  await homeLoaded(page);
  await expect(page.getByTestId("home-analysis-date")).toContainText(`${live.query.date} 기준 · 실시간 시세 아님`);
  await expect(page.getByTestId("home-top-date")).toHaveText(live.cases[0].date);
  await expect(page.getByTestId("home-current-return")).toHaveText(pct(live.query.path.spy_cum_return.at(-1), true));
  await expect(page.getByTestId("home-crash")).toHaveText(pct(live.risk.crash_prob));
  await expect(page.getByTestId("home-volatility")).toHaveText(live.risk.fwd_vol_20d === null ? "미제공" : pct(live.risk.fwd_vol_20d));
  await expect(page.getByTestId("home-return-median")).toHaveText(pct(live.risk.fwd_return_20d_quantiles.p50, true));
  await expect(page.getByTestId("home-cards")).toContainText(`과거 평균 ${pct(live.risk.crash_prob_base_rate)}`);
  await expect(page.getByTestId("home-method")).toHaveText(methods.methods[methods.default]);
  const rows = page.locator(".portal-table tbody tr");
  await expect(rows).toHaveCount(live.cases.length);
  for (const [i, c] of live.cases.entries()) {
    await expect(rows.nth(i).locator("th")).toHaveText(c.date);
    await expect(rows.nth(i).locator("td").nth(1)).toHaveText(c.similarity.toFixed(3));
    await expect(rows.nth(i).locator("td").nth(2)).toHaveText(pct(c.fwd_return_20d, true));
  }
  // 기준일 이후 20거래일이 아직 없으면 '관측 중'(미확정)으로 두고 추정값과 섞지 않는다.
  if (live.actual === null) {
    await expect(page.getByTestId("home-forward-return")).toHaveText("관측 중");
    await expect(page.getByTestId("home-forward-mdd")).toHaveText("관측 중");
    await expect(page.getByTestId("home-compare-note")).toContainText("미확정");
  }
  // VIX가 기준일 값이 아니면(정상 게시 지연) 실제 관측일을 함께 적는다(새 AI만 관측일을 보낸다).
  const vixObs = live.query.inputs_asof?.features?.vix;
  if (vixObs && vixObs !== live.query.date) await expect(page.getByTestId("home-vix")).toContainText(`${vixObs} 관측`);
  await page.waitForTimeout(300);
  expect(t.snapshot()).toEqual({ health: 1, methods: 1, search: 1 });

  // 상세 분석 열기: 같은 날짜·방식으로 열고, 조건은 주소에서 지운다. 같은 조건이라 다시 요청하지 않는다.
  await page.getByTestId("home-open-service").click();
  await expect(page).toHaveURL("/service");
  await openAnalysis(page);
  await expect(page.locator(".result-caption")).toContainText(live.query.date);
  await expect(page.getByLabel("분석 기준일", { exact: true })).toHaveValue(live.query.date);
  await expect(page.getByLabel("분석 방식", { exact: true })).toHaveValue(methods.default);
  await expect(page.getByTestId("volatility")).toHaveText(live.risk.fwd_vol_20d === null ? "미제공" : pct(live.risk.fwd_vol_20d));
  expect(t.snapshot()).toEqual({ health: 1, methods: 1, search: 1 });

  // 사용자가 고른 다른 날짜는 홈을 다녀와도 그대로이고, 홈은 캐시된 최신 분석을 다시 보내지 않는다.
  await page.getByLabel("분석 기준일", { exact: true }).fill("2020-03-16");
  await page.getByRole("button", { name: "분석하기", exact: true }).click();
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  const menu = page.getByRole("navigation", { name: "주 메뉴" });
  await menu.getByRole("link", { name: "홈", exact: true }).click();
  await homeLoaded(page);
  await expect(page.getByTestId("home-top-date")).toHaveText(live.cases[0].date);
  await menu.getByRole("link", { name: "시장 분석", exact: true }).click();
  await openAnalysis(page);
  await expect(page.locator(".result-caption")).toContainText("2020-03-16");
  expect(t.snapshot()).toEqual({ health: 1, methods: 1, search: 2 });
  expect(t.searches).toEqual([`${health.date_end}|${methods.default}`, `2020-03-16|${methods.default}`]);
  expect(errors).toEqual([]);
});

test("a held update shows the last good analysis with the reason on home and in the analysis, without hiding results", async ({ page }) => {
  let end = "";
  await routeHealth(page, (h) => {
    end = String(h.date_end);
    return {
      ...h,
      data_quality: {
        status: "held", active_data_date: end, update_result: "held", candidate_data_date: "2099-01-02",
        last_attempt_at: "2099-01-02T23:31:05", last_success_at: `${end}T23:31:02`,
        reasons: [{ code: "STALE_INPUTS", message: "허용 지연 초과: VIX 2098-12-28(3거래일 지연, 허용 2)" }],
        stale_inputs: [], series: [], cpi: null,
      },
    };
  });
  await page.goto("/");
  await homeLoaded(page);
  const notice = page.getByTestId("data-quality-notice");
  await expect(notice).toHaveAttribute("data-kind", "held");
  await expect(notice).toContainText("최신 데이터 갱신 보류");
  await expect(notice).toContainText(`마지막 정상 데이터(${end})`);
  await expect(notice).toContainText("허용 지연 초과: VIX 2098-12-28");
  await expect(notice).toContainText("2099-01-02 23:31");
  await expect(page.getByRole("alert")).toHaveCount(0);                    // 보류는 오류가 아니라 안내
  await expect(page.getByTestId("home-analysis-date")).toContainText(`${end} 기준`); // 마지막 정상 분석은 그대로 보여 준다
  await page.getByTestId("home-open-service").click();
  await openAnalysis(page);
  await expect(page.locator(".analysis-section").getByTestId("data-quality-notice")).toHaveAttribute("data-kind", "held");
  await expect(page.getByTestId("volatility")).toBeVisible();
});

test("a normal posting delay is explained beside the values instead of raised as an error, down to the indicator evidence", async ({ page }) => {
  let prev = "";
  await page.route("**/api/v1/analysis/search?**", async (route) => {
    const real = await (await route.fetch()).json();
    const date = real.query.date;
    prev = previousWeekday(date);
    const series = [["vix", "VIX", 2], ["vix3m", "VIX3M", 2], ["dgs2", "2년 금리", 3], ["dgs10", "10년 금리", 3]].map(([key, label, allowed]) => ({
      key, label, obs_date: prev, lag: 1, allowed, status: "delayed",
    }));
    await route.fulfill({
      json: {
        ...real,
        query: {
          ...real.query,
          inputs_asof: {
            date, status: "delayed", series, cpi: real.query.inputs_asof?.cpi ?? { ref_month: null, release: null },
            features: { vix: prev, rv20: date, ret20: date, dd: date, vix_ratio: prev, dgs2: prev, term: prev, cpi: null },
          },
        },
      },
    });
  });
  await routeHealth(page, (h) => ({
    ...h, stale: false, business_days_behind: 0,   // 데이터 지연(stale) 안내와 섞이지 않게 정상 게시 지연만 남긴다
    data_quality: { status: "delayed", active_data_date: h.date_end, update_result: "success", reasons: [], stale_inputs: [], series: [], cpi: null },
  }));
  await page.goto("/");
  await homeLoaded(page);
  await expect(page.getByTestId("home-obs-note")).toContainText(`VIX·VIX3M·2년 금리·10년 금리 ${prev} 관측값 사용 (정상 게시 지연`);
  await expect(page.getByTestId("home-vix")).toContainText(`${prev} 관측`);
  await expect(page.getByTestId("data-quality-notice")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByTestId("home-open-service").click();
  await openAnalysis(page);
  await expect(page.getByTestId("market-vix")).toContainText(`${prev} 관측값`);
  await expect(page.locator(".market-state-title")).toContainText("일부 지표는 직전 관측값");
  await expect(page.locator(".market-state-title")).not.toContainText("종가 기준");
  await expect(page.getByTestId("obs-note")).toContainText("정상 게시 지연");
  await page.locator(".case-strip button").first().click();
  await expect(page.getByTestId("feature-obs").first()).toContainText(`${prev} 관측`);
});

test("an API failure shows a clear error and retry without falling back to example data; recovery shows the analysis", async ({ page }) => {
  let fail = true;
  await page.route("**/api/v1/analysis/search?**", (route) =>
    fail
      ? route.fulfill({ status: 429, headers: { "Retry-After": "2" }, json: { code: "RATE_LIMITED", message: "요청이 많습니다. 2초 후 다시 시도해 주세요." } })
      : route.continue(),
  );
  await page.goto("/");
  const error = page.getByTestId("home-error");
  await expect(error).toContainText("최신 분석을 불러오지 못했습니다. 요청이 많습니다. 2초 후 다시 시도해 주세요.");
  await expect(error.getByRole("button", { name: /^다시 시도 \(\d초 후\)$/ })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByTestId("home-top-date")).toHaveText("—");
  await expect(page.locator(".portal-table")).toHaveCount(0);              // 예시 표로 대신하지 않는다
  await expect(page.getByTestId("home-cases-empty")).toBeVisible();
  await expect(page.getByTestId("home-open-service")).toHaveAttribute("href", "/service");
  fail = false;
  const retry = error.getByRole("button", { name: "다시 시도", exact: true });
  await expect(retry).not.toHaveAttribute("aria-disabled", "true", { timeout: 4000 });
  await retry.click();
  await homeLoaded(page);
  await expect(page.getByTestId("home-error")).toHaveCount(0);
  await expect(page.locator(".portal-table tbody tr").first()).toBeVisible();
});

test("home follows the server's data date and method settings, and shows observed outcomes once they exist", async ({ page }) => {
  const t = track(page);
  // 다른 서버 설정(과거 데이터 날짜·다른 λ)인 상황: 화면 값은 모두 서버에서 온다.
  await routeHealth(page, (h) => ({ ...h, date_end: "2026-10-01", data_date: "2026-10-01" }));
  await page.route("**/api/v1/analysis/methods", async (route) => {
    const real = await (await route.fetch()).json();
    await route.fulfill({ json: { ...real, methods: { ...real.methods, [real.default]: "B2 통계 요약 + E7 CNN 임베딩 (λ=0.5, 기본)" } } });
  });
  await page.goto("/");
  await homeLoaded(page);
  await expect(page.getByTestId("home-analysis-date")).toContainText("2026-10-01 기준");
  await expect(page.getByTestId("home-method")).toHaveText("B2 통계 요약 + E7 CNN 임베딩 (λ=0.5, 기본)");
  expect(t.searches[0]).toMatch(/^2026-10-01\|/);
  // 2026-10-01 이후 20거래일은 이미 지나 실제 결과가 있다 → 관측값으로 보여 준다.
  await expect(page.getByTestId("home-forward-return")).not.toHaveText("관측 중");
  await expect(page.getByTestId("home-forward-return")).toHaveText(/^[+−]?\d+\.\d%$/);
  await expect(page.getByTestId("home-compare-note")).toContainText("실제 관측값");
  // 서버 날짜가 바뀌면(새로 열면) 그 날짜로 다시 분석한다.
  await page.unrouteAll();
  await page.reload();
  await homeLoaded(page);
  await expect(page.getByTestId("home-analysis-date")).not.toContainText("2026-10-01 기준");
  expect(t.searches.at(-1)).not.toMatch(/^2026-10-01\|/);
});

test("the live home fits 390px and 320px screens without horizontal overflow", async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await homeLoaded(page);
    await expect(page.locator(".portal-table tbody tr").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `home @${width}`).toBe(true);
  }
});
