import { expect, test } from "@playwright/test";

test("renders the home route and opens the service from its primary link", async ({ page }) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { level: 1, name: /투자의 힌트를 찾다/ });
  await expect(heading).toBeVisible();
  await expect(page.locator(".histock-home")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  const menu = page.getByRole("navigation", { name: "주 메뉴" });
  await expect(menu.getByRole("link", { name: "서비스 소개" })).toHaveAttribute("aria-current", "page");
  await expect(menu.getByText("분석 방법", { exact: true })).toBeVisible();
  await expect(menu.getByText("이용 가이드", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "히스톡 시작하기" }).click();
  await expect(page).toHaveURL("/service");
  await expect(page.locator(".site-header")).toBeVisible();
  await expect(page.locator(".market-nav")).toHaveCount(0);

  await page.reload();
  await expect(page.locator(".site-header")).toBeVisible();

  await page.goBack();
  await expect(heading).toBeVisible();
});

test("redirects the previous HTML entry URL to the home route", async ({ page }) => {
  await page.goto("/index.html");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /투자의 힌트를 찾다/ })).toBeVisible();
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
