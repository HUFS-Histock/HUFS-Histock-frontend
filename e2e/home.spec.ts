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

test("home names the server's supported tickers, keeps SPY as the home analysis and opens each ticker in the service", async ({ page, request }) => {
  const list = (await (await request.get("/api/v1/analysis/tickers")).json()) as { tickers: { ticker: string; harx_vol_index: { label: string } }[] };
  const symbols = list.tickers.map((t) => t.ticker);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /SPY 20거래일 흐름/ })).toBeVisible();
  // 지원 종목은 서버 목록 그대로(정적 목록 없음). 홈 분석은 기본 종목 SPY다.
  await expect(page.getByTestId("home-supported")).toHaveText(`지원 종목 ${symbols.join(" · ")}`);
  const tickers = page.getByTestId("home-tickers");
  await expect(tickers.locator("li[data-ticker]")).toHaveCount(symbols.length);
  for (const [i, t] of list.tickers.entries()) {
    await expect(tickers.locator("li[data-ticker]").nth(i)).toHaveAttribute("data-ticker", t.ticker);
    await expect(tickers.locator(`li[data-ticker="${t.ticker}"]`)).toContainText(`HAR-X · ${t.harx_vol_index.label} 입력`);
  }
  await expect(tickers.locator('li[data-ticker="SPY"]')).toContainText("홈 기본");
  await expect(page.getByTestId("home-aside-tickers").getByRole("link")).toHaveText(symbols);
  // 연구 판정 문구는 홈에 두지 않는다.
  for (const word of ["사전 등록", "채택", "Phase"]) await expect(page.locator("body"), word).not.toContainText(word);
  // 홈의 표는 최신 분석의 유사 사례 표 하나다(종목 카드는 표가 아님).
  await expect(page.locator(".portal-table")).toHaveCount(1);
  await expect(page.locator(".portal-footer")).toContainText("HISTOCK · 20거래일 유사 국면 분석");
  await expect(page.getByTestId("home-open-spy")).toHaveAttribute("href", "/service");
  for (const t of symbols.filter((s) => s !== "SPY"))
    await expect(page.getByTestId(`home-open-${t.toLowerCase()}`)).toHaveAttribute("href", `/service?ticker=${t}`);
  const other = symbols.find((s) => s !== "SPY");
  if (other) {
    await page.getByTestId(`home-open-${other.toLowerCase()}`).click();
    await expect(page).toHaveURL(`/service?ticker=${other}`);
  }
});

// Phase 17: 분석 방법은 서비스가 제공하는 분석 원리만 5개 절로 설명한다. 연구 결과·판정·실험 수치는 서비스 화면에서 뺐다(연구 보고서에 있음).
test("method page explains the five service sections, keeps the facts needed to read the indicators and shows no research results", async ({ page, request }) => {
  const list = (await (await request.get("/api/v1/analysis/tickers")).json()) as { tickers: { ticker: string }[] };
  const symbols = list.tickers.map((t) => t.ticker);
  await page.goto("/method");
  await expect(page.locator("#main h1")).toHaveText("분석 방법");
  const nav = page.getByTestId("method-nav").locator('a[href^="#"]');
  await expect(nav).toHaveCount(5);
  const titles = ["데이터 수집 및 전처리", "유사 시장 분석", "AI 분석 구조", "위험 분석", "과거 유사 시장 이후 흐름"];
  for (const [i, title] of titles.entries()) {
    const section = page.getByTestId(`method-sec-${i + 1}`);
    await expect(section.getByRole("heading", { level: 2 })).toContainText(title);
    await expect(section.getByRole("heading", { level: 2 })).toContainText(String(i + 1).padStart(2, "0"));
    await expect(nav.nth(i)).toContainText(title);
  }
  const main = page.locator("#main .portal-main");
  for (const fact of [
    "그날 장 마감 때 알 수 있었던 값",
    "CNN은 미래 주가나 수익률을 출력하지 않습니다",
    "B2 25% + CNN 75%",
    "유사도(−1~1)는 닮은 정도이며 확률이 아닙니다",
    "CNN 한 벌을 모든 지원 종목이 함께 씁니다",
    "2021년까지의 데이터로 학습한 고정 모델",
    "급락 = 이후 20거래일 최대낙폭 5% 이상",
    "미래 예측값이나 통계적 신뢰구간이 아닙니다",
    "실제 관측값",
    "미래 수익률을 보장하지 않습니다",
  ])
    await expect(main, fact).toContainText(fact);
  // 내부 개발 단계·연구 판정·실험 수치는 서비스 화면에 없다.
  for (const word of ["Phase", "연구 결과", "채택", "사전 등록", "비열등", "부트스트랩", "AAPL", "MSFT", "TSLA", "우월", "선택 편향", "수업"])
    await expect(page.locator("#main"), word).not.toContainText(word);
  await expect(page.getByTestId("phase14-summary")).toHaveCount(0);
  await expect(page.getByTestId("phase16-table")).toHaveCount(0);
  // 목차 링크는 같은 페이지의 절로 옮긴다.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await nav.nth(2).click();
  await expect(page).toHaveURL("/method#method-multi");
  await expect(page.getByTestId("method-sec-3").getByRole("heading", { level: 2 })).toBeInViewport();

  // AI 분석 구조: 7단계 흐름도(공통 CNN과 종목별 단계 구분), 지원 종목 표는 서버 목록.
  const flow = page.getByTestId("multi-ticker-flow");
  const steps = flow.getByTestId("flow-step");
  await expect(steps).toHaveCount(7);
  const names = ["종목 선택", "종목별 데이터 수집", "공통 특징 추출", "공통 CNN", "종목별 임베딩", "같은 종목의 과거 사례 검색", "위험 추정"];
  for (const [i, name] of names.entries()) await expect(steps.nth(i)).toContainText(name);
  await expect(steps.nth(3)).toHaveAttribute("data-scope", "shared");
  await expect(steps.nth(4)).toHaveAttribute("data-scope", "ticker");
  await expect(page.getByTestId("shared-vs-ticker")).toContainText("CNN 가중치");
  await expect(page.getByTestId("method-tickers").locator("tbody th")).toHaveText(symbols);
  await expect(page.getByTestId("method-aside-tickers")).toHaveText(symbols.join(" · "));

  // CNN 구조는 접힌 영역에서 키보드로 연다.
  const cnn = page.getByTestId("cnn-details");
  await expect(cnn).not.toHaveAttribute("open", "");
  await expect(page.getByTestId("cnn-architecture")).toBeHidden();
  await cnn.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("cnn-architecture")).toBeVisible();
  await expect(page.getByTestId("cnn-architecture")).toContainText("64차원");
  // 위험 분석: 급락 기준과 수익률 범위의 뜻.
  await expect(page.getByTestId("method-risk-crash")).toContainText("이후 20거래일 최대낙폭 5% 이상");
  await expect(page.getByTestId("method-risk-vol")).toContainText("HAR-X");
  await expect(page.getByTestId("method-sec-5").getByTestId("after-window-diagram")).toContainText("실제 데이터가 아닙니다");
});

test("earlier method anchors still open the section that now holds the same content", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [old, n] of [["method-b2", 2], ["method-hybrid", 2], ["method-cnn", 3], ["method-research", 3], ["method-after", 5], ["method-validity", 1]] as const) {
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
  // 유사 시장 비교 단계: 시장 분석 화면 '검색 근거' 표의 지표 이름·판단(비슷·중간·다름)으로 설명하고, 실제 응답 예시를 같은 형식으로 보여 준다.
  const compare = page.locator("section#compare");
  await expect(compare.getByRole("heading", { level: 3, name: "현재와 과거의 시장 지표 비교" })).toBeVisible();
  for (const label of ["최근 20일 수익률", "VIX(공포지수)", "VIX 기간구조", "1년 고점 대비", "2년 금리", "장단기 금리차", "물가상승률", "비슷·중간·다름"])
    await expect(compare.locator(".guide-desc"), label).toContainText(label);
  const example = compare.getByTestId("guide-feature-example");
  await expect(example.locator("thead th")).toHaveText(["지표", "현재", "과거", "판단"]);
  await expect(example.locator("tbody th")).toHaveText(["VIX", "최근 20일 수익률", "최근 20일 변동성", "물가상승률"]);
  await expect(example.locator("tbody .grade")).toHaveText(["비슷", "비슷", "중간", "다름"]);
  await expect(example.locator("tbody tr").first()).toContainText("25.5");
  await expect(compare).toContainText("실제 응답 예시");
  const list = (await (await page.request.get("/api/v1/analysis/tickers")).json()) as { tickers: { ticker: string }[] };
  await expect(page.getByTestId("guide-tickers").locator("tbody th")).toHaveText(list.tickers.map((t) => t.ticker));
  await expect(page.getByTestId("guide-methods")).not.toBeEmpty();
  await expect(page.getByTestId("guide-notices")).toContainText("최신 데이터 갱신 보류");
  // 기술적인 모델 설명은 가이드에 두지 않는다(분석 방법에서 확인).
  await expect(page.locator("#main .guide-desc", { hasText: "임베딩" })).toHaveCount(0);
});
