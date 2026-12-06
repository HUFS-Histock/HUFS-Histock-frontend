import { test, expect } from "./support/test";

const baseStyle = (page: import("@playwright/test").Page) =>
  page.evaluate(() => ({
    font: getComputedStyle(document.documentElement).fontFamily.split(",")[0],
    size: getComputedStyle(document.documentElement).fontSize,
    header: document.querySelector(".site-header")?.getBoundingClientRect().height,
    menu: document.querySelector(".global-nav")?.getBoundingClientRect().height,
  }));

test("home shares the analysis header and menu, shows the server's latest analysis date, and opens the service from its primary link", async ({ page, request }) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  await page.goto("/");
  const heading = page.getByRole("heading", { level: 1, name: /SPY 20거래일 흐름/ });
  await expect(heading).toBeVisible();
  const menu = page.getByRole("navigation", { name: "주 메뉴" });
  await expect(menu.getByRole("link", { name: "홈", exact: true })).toHaveAttribute("aria-current", "page");
  for (const name of ["시장 분석", "이용 가이드", "분석 방법"]) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  // 홈은 고정 예시 대신 서버의 최신 분석을 보여 주고, 기준일을 밝혀 실시간 시세처럼 보이지 않는다.
  await expect(page.getByTestId("home-analysis-date")).toHaveText(`최신 분석 서버 ${health.date_end} 기준 · 실시간 시세 아님`);
  await expect(page.getByTestId("home-top-date")).not.toHaveText("—");
  // 홈과 분석 화면은 같은 글꼴·기본 크기·머리글·메뉴 높이를 쓴다(하나의 서비스).
  const homeStyle = await baseStyle(page);
  expect(homeStyle).toEqual({ font: "Arial", size: "14px", header: 76, menu: 48 });

  await page.getByRole("link", { name: "상세 분석 열기" }).click();
  await expect(page).toHaveURL("/service");
  await expect(page.locator(".site-header")).toBeVisible();
  await expect(menu.getByRole("link", { name: "시장 분석", exact: true })).toHaveAttribute("aria-current", "page");
  expect(await baseStyle(page)).toEqual(homeStyle);

  await page.reload();
  await expect(page.locator(".site-header")).toBeVisible();

  await page.goBack();
  await expect(heading).toBeVisible();
});

test("redirects the previous HTML entry URL to the home route", async ({ page }) => {
  await page.goto("/index.html");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /SPY 20거래일 흐름/ })).toBeVisible();
});

test("home and method pages show the server's data date and analysis settings", async ({ page, request }) => {
  const health = await (await request.get("/api/v1/analysis/health")).json();
  const methods = await (await request.get("/api/v1/analysis/methods")).json();
  await page.goto("/");
  await expect(page.getByTestId("home-data-date")).toHaveText(`${health.date_end}까지 분석 가능`);
  await expect(page.getByTestId("home-method")).toHaveText(methods.methods[methods.default]);
  await page.getByRole("navigation", { name: "주 메뉴" }).getByRole("link", { name: "분석 방법", exact: true }).click();
  await expect(page).toHaveURL("/method");
  for (const desc of Object.values(methods.methods) as string[]) await expect(page.getByTestId("method-kinds")).toContainText(desc);
});

test("home, guide and method pages never overflow horizontally from 1600px to 320px", async ({ page }) => {
  for (const width of [1600, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/guide", "/method"]) {
      await page.goto(path);
      await expect(page.locator(".global-nav")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} @${width}`).toBe(true);
    }
  }
});

test("a page opened from a link starts at the top instead of keeping the previous page's scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/");
  await page.getByRole("link", { name: /^분석 방법/ }).last().scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.getByRole("link", { name: /^분석 방법/ }).last().click();
  await expect(page).toHaveURL("/method");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

// Phase 15-G: 이용 가이드를 5단계로 줄였다(앵커 ticker·chart·compare·indicators는 그대로, 합쳐진 이전 단계의 앵커는 같은 뜻의 단계로 간다).
test("guide steps linked from home or opened by address scroll into view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: /^04/ }).click();
  await expect(page).toHaveURL("/guide#indicators");
  await expect(page.locator("section#indicators").getByText("STEP 05", { exact: true })).toBeInViewport();
  await page.goto("/guide#compare");
  await expect(page.locator("section#compare").getByText("STEP 04", { exact: true })).toBeInViewport();
  // 이전 주소도 같은 뜻의 단계로 간다: #spy → 종목 선택, 10단계 시절 #method·#after·#reliability → 합쳐진 단계.
  for (const [old, id, step] of [["spy", "ticker", "01"], ["method", "date", "02"], ["top5", "compare", "04"], ["after", "compare", "04"], ["reliability", "indicators", "05"]]) {
    await page.goto("/");
    await page.goto(`/guide#${old}`);
    await expect(page.locator(`section#${id}`).getByText(`STEP ${step}`, { exact: true }), `#${old}`).toBeInViewport();
  }
});

test("each guide menu link scrolls to its own step", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/guide");
  const links = page.getByRole("navigation", { name: "가이드 목차" }).locator('a[href^="#"]');
  const targets = ["ticker", "date", "chart", "compare", "indicators"];
  await expect(links).toHaveCount(targets.length);

  for (const [index, id] of targets.entries()) {
    const section = page.locator(`section#${id}`);
    await expect(section).toHaveCount(1);
    await links.nth(index).click();
    await expect(page).toHaveURL(`/guide#${id}`);
    await expect(section.getByText(`STEP ${String(index + 1).padStart(2, "0")}`, { exact: true })).toBeInViewport();
  }
});

test("home names the supported tickers, keeps SPY as the home analysis and opens QQQ and NVDA in the service", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /SPY 20거래일 흐름/ })).toBeVisible();
  await expect(page.getByTestId("home-supported")).toContainText("SPY · QQQ · NVDA");
  const tickers = page.getByTestId("home-tickers");
  await expect(tickers).toContainText("SPY");
  await expect(tickers).toContainText("QQQ");
  await expect(tickers).toContainText("NVDA");
  await expect(tickers).toContainText("VXN");
  await expect(tickers.locator("li[data-ticker]")).toHaveCount(3);
  await expect(tickers).toContainText("개별 주식은 사전 등록 평가를 모두 통과한 NVDA만 지원합니다");
  // 홈의 표는 최신 분석의 유사 사례 표 하나다(종목 카드는 표가 아님).
  await expect(page.locator(".portal-table")).toHaveCount(1);
  await expect(page.locator(".portal-footer")).toContainText("SPY·QQQ·NVDA 20거래일 유사 국면 분석");
  await expect(page.getByTestId("home-open-spy")).toHaveAttribute("href", "/service");
  await expect(page.getByTestId("home-open-qqq")).toHaveAttribute("href", "/service?ticker=QQQ");
  await expect(page.getByTestId("home-open-nvda")).toHaveAttribute("href", "/service?ticker=NVDA");
  await page.getByTestId("home-open-qqq").click();
  await expect(page).toHaveURL("/service?ticker=QQQ");
});

// Phase 15-G: 분석 방법을 5개 절로 합쳤다. 핵심 사실(아래 목록)은 줄여도 남아 있어야 하고, 세부 구조·수치는 접힌 영역에 있다.
test("method page explains sections 1 to 5, keeps the key facts, the multi-ticker flow and the details in collapsibles", async ({ page }) => {
  await page.goto("/method");
  await expect(page.locator("#main h1")).toHaveText("분석 방법");
  const nav = page.getByTestId("method-nav").locator('a[href^="#"]');
  await expect(nav).toHaveCount(5);
  const titles = ["데이터와 시장 특징", "유사 시장 검색", "공통 CNN 기반 다중 종목 구조", "위험 추정과 이후 20거래일", "연구 결과와 한계"];
  for (const [i, title] of titles.entries()) {
    const section = page.getByTestId(`method-sec-${i + 1}`);
    await expect(section.getByRole("heading", { level: 2 })).toContainText(title);
    await expect(section.getByRole("heading", { level: 2 })).toContainText(String(i + 1).padStart(2, "0"));
  }
  const main = page.locator("#main .portal-main");
  for (const fact of [
    "CNN은 미래 주가나 수익률을 출력하지 않습니다",
    "B2 25% + CNN 75%",
    "SPY는 VIX, QQQ·NVDA는",
    "실제 관측값",
    "서비스 데이터 기간이며 모델 평가 기간(5절)과 다릅니다",
    "누수 없이 평가할 수 있는 구간은 2022년 이후뿐",
  ])
    await expect(main, fact).toContainText(fact);
  // 목차 링크는 같은 페이지의 절로 옮긴다.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await nav.nth(2).click();
  await expect(page).toHaveURL("/method#method-multi");
  await expect(page.getByTestId("method-sec-3").getByRole("heading", { level: 2 })).toBeInViewport();

  // 다중 종목 흐름도: 7단계, 공통(CNN)과 종목별 단계를 구분한다.
  const flow = page.getByTestId("multi-ticker-flow");
  const steps = flow.getByTestId("flow-step");
  await expect(steps).toHaveCount(7);
  const names = ["종목 선택", "종목별 데이터 수집", "공통 특징 추출", "공통 CNN", "종목별 임베딩", "같은 종목의 과거 사례 검색", "위험 추정"];
  for (const [i, name] of names.entries()) await expect(steps.nth(i)).toContainText(name);
  await expect(steps.nth(3)).toHaveAttribute("data-scope", "shared");
  await expect(steps.nth(4)).toHaveAttribute("data-scope", "ticker");
  await expect(page.getByTestId("shared-vs-ticker")).toContainText("CNN 가중치");
  await expect(page.getByTestId("method-sec-3")).toContainText("모든 조건을 통과한 NVDA만 지원합니다");
  await expect(page.getByTestId("method-sec-3")).toContainText("그 밖의 개별 주식과 미국 외 시장은");

  // CNN 구조·학습·λ 배경은 접힌 영역에서 키보드로 연다.
  const search = page.getByTestId("search-details");
  await expect(search).not.toHaveAttribute("open", "");
  await expect(page.getByTestId("cnn-architecture")).toBeHidden();
  await search.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("cnn-architecture")).toBeVisible();
  await expect(page.getByTestId("cnn-architecture")).toContainText("64차원");

  // Phase 14: 요약·한계는 보이고, 세부 수치는 접힌 영역 안에 있다.
  await expect(page.getByTestId("phase14-summary")).toContainText("입증되지 않음");
  await expect(page.getByTestId("phase14-summary")).toContainText("경계선");
  await expect(page.getByTestId("phase14-limits")).toContainText("VIX 15 미만");
  // Phase 16: 개별 주식 4개 판정 표는 펼쳐 두고, 채택(NVDA)만 지원이라고 적는다.
  const p16 = page.getByTestId("phase16-table");
  await expect(p16).toBeVisible();
  await expect(p16.locator("tbody tr")).toHaveCount(4);
  await expect(p16.locator('tr[data-verdict="채택"]')).toHaveCount(1);
  await expect(p16.locator('tr[data-verdict="채택"]')).toContainText("NVDA");
  await expect(p16.locator('tr[data-verdict="채택"]')).toContainText("채택 · 지원");
  for (const t of ["MSFT", "TSLA", "AAPL"]) await expect(p16.locator("tr", { hasText: t })).toContainText("미지원");
  await expect(p16.locator("tr", { hasText: "AAPL" })).toContainText("보류");
  await expect(page.getByTestId("phase16-summary")).toContainText("개별 주식 일반으로 넓히지 않습니다");
  const details = page.getByTestId("phase14-details");
  await expect(details).not.toHaveAttribute("open", "");
  const table = details.getByTestId("phase14-table");
  await expect(table).toBeHidden();
  await details.locator("summary").click();
  await expect(table).toBeVisible();
  await expect(table).toContainText("−0.0237");
  await expect(table).toContainText("[−0.0542, +0.0086]");
  const forest = details.getByTestId("phase14-forest");
  for (const block of ["10일", "20일 · 사전 등록", "40일", "60일"]) await expect(forest).toContainText(block);
  await expect(forest.locator("li[data-pass=false]")).toHaveCount(2);
  await expect(details.getByTestId("phase14-regimes")).toContainText("0.1770 · 최저");
});

test("earlier method anchors still open the section that now holds the same content", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [old, n] of [["method-b2", 2], ["method-cnn", 2], ["method-hybrid", 2], ["method-after", 4], ["method-validity", 5]] as const) {
    await page.goto("/");
    await page.goto(`/method#${old}`);
    await expect(page.getByTestId(`method-sec-${n}`).getByRole("heading", { level: 2 }), `#${old}`).toBeInViewport();
  }
});

test("guide has five steps, explains the 20-day window against chart ranges and labels examples", async ({ page }) => {
  await page.goto("/guide");
  const steps = page.getByTestId("guide-steps").locator("section.portal-step");
  await expect(steps).toHaveCount(5);
  for (let i = 0; i < 5; i++) await expect(steps.nth(i).locator(".portal-step-number")).toHaveText(`STEP ${String(i + 1).padStart(2, "0")}`);
  await expect(page.locator("section#chart")).toContainText("분석 구간은 언제나 기준일까지 20거래일");
  await expect(page.locator("section#chart").getByTestId("range-diagram")).toContainText("설명용 그림");
  await expect(page.locator("section#indicators")).toContainText("실제 응답 예시");
  await expect(page.locator("section#compare").getByTestId("after-window-diagram")).toContainText("실제 데이터가 아닙니다");
  await expect(page.locator("section#compare")).toContainText("예측이나 신뢰구간이 아닙니다");
  await expect(page.getByTestId("guide-tickers")).toContainText("QQQ");
  await expect(page.getByTestId("guide-methods")).not.toBeEmpty();
  await expect(page.getByTestId("guide-notices")).toContainText("최신 데이터 갱신 보류");
  // 기술적인 모델 설명은 가이드에 두지 않는다(분석 방법에서 확인).
  await expect(page.locator("#main .guide-desc", { hasText: "임베딩" })).toHaveCount(0);
});
