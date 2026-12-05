import { expect, test } from "@playwright/test";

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

test("guide steps linked from home or opened by address scroll into view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: /^04/ }).click();
  await expect(page).toHaveURL("/guide#indicators");
  await expect(page.locator("section#indicators").getByText("STEP 04", { exact: true })).toBeInViewport();
  await page.goto("/guide#compare");
  await expect(page.locator("section#compare").getByText("STEP 03", { exact: true })).toBeInViewport();
});

test("each guide menu link scrolls to its own step", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/guide");
  const links = page.getByRole("navigation", { name: "가이드 목차" }).locator('a[href^="#"]');
  const targets = ["spy", "chart", "compare", "indicators"];
  await expect(links).toHaveCount(targets.length);

  for (const [index, id] of targets.entries()) {
    const section = page.locator(`section#${id}`);
    await expect(section).toHaveCount(1);
    await links.nth(index).click();
    await expect(page).toHaveURL(`/guide#${id}`);
    await expect(section.getByText(`STEP 0${index + 1}`, { exact: true })).toBeInViewport();
  }
});
