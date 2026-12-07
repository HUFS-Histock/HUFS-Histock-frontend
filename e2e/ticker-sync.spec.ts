import { test, expect } from "./support/test";
import type { APIRequestContext, Page } from "@playwright/test";

/**
 * 지원 종목 동기화(Phase 17): 홈 카드·지원 종목 문구·분석 개요·이용 가이드·분석 방법·종목 검색창·종목 정보 탭이
 * 서버 종목 목록(/api/v1/analysis/tickers)과 같고, 꺼진 종목은 어디에도 지원 종목으로 나오지 않는다.
 * 활성 종목을 줄인 구성마다 같은 spec을 돌린다: HISTOCK_TICKERS=SPY / SPY,QQQ / SPY,QQQ,NVDA 로 로컬 스택을 다시 시작한 뒤
 * HISTOCK_EXPECT_TICKERS=<같은 목록>을 주면 서버 목록이 그 구성과 같은지도 확인한다(목록이 바뀌지 않았는데 통과하는 일 방지).
 */
const KNOWN = ["SPY", "QQQ", "NVDA"];

async function enabled(request: APIRequestContext): Promise<string[]> {
  const res = await request.get("/api/v1/analysis/tickers");
  expect(res.status(), `/api/v1/analysis/tickers → ${res.status()}`).toBe(200);
  const list = (await res.json()) as { default: string; tickers: { ticker: string }[] };
  expect(list.default).toBe("SPY");
  return list.tickers.map((t) => t.ticker);
}
/** 꺼진 알려진 종목(예: SPY,QQQ 구성의 NVDA)이 지원 종목처럼 보이지 않는다. */
async function noDisabled(page: Page, tickers: string[], where: string) {
  for (const off of KNOWN.filter((t) => !tickers.includes(t))) await expect(page.locator("body"), `${where}: ${off}`).not.toContainText(off);
}

test("the server list is the configured set and SPY is the default", async ({ request }) => {
  const tickers = await enabled(request);
  const expected = process.env.HISTOCK_EXPECT_TICKERS;
  if (expected) expect(tickers).toEqual(expected.split(","));
  expect(tickers[0]).toBe("SPY");
});

test("home: cards, supported text, aside links and examples follow the server list; the home analysis stays SPY", async ({ page, request }) => {
  const tickers = await enabled(request);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /SPY 20거래일 흐름/ })).toBeVisible();
  await expect(page.getByTestId("home-supported")).toHaveText(`지원 종목 ${tickers.join(" · ")}`);
  const cards = page.getByTestId("home-tickers").locator("li[data-ticker]");
  await expect(cards).toHaveCount(tickers.length);
  for (const [i, t] of tickers.entries()) await expect(cards.nth(i)).toHaveAttribute("data-ticker", t);
  await expect(page.getByTestId("home-tickers").locator(".portal-section-head small")).toHaveText(`지원 종목 ${tickers.join(" · ")} · 공통 CNN`);
  await expect(page.getByTestId("home-aside-tickers").getByRole("link")).toHaveText(tickers);
  await noDisabled(page, tickers, "home");
});

test("guide and method pages list exactly the server tickers", async ({ page, request }) => {
  const tickers = await enabled(request);
  await page.goto("/guide");
  await expect(page.getByTestId("guide-tickers").locator("tbody th")).toHaveText(tickers);
  await noDisabled(page, tickers, "guide");
  await page.goto("/method");
  await expect(page.getByTestId("method-tickers").locator("tbody th")).toHaveText(tickers);
  await expect(page.getByTestId("method-aside-tickers")).toHaveText(tickers.join(" · "));
  await noDisabled(page, tickers, "method");
});

test("service: the search box offers only the server tickers, the info tab names them, and a disabled ticker opens SPY with a notice", async ({ page, request }) => {
  const tickers = await enabled(request);
  await page.goto("/service");
  await expect(page.getByTestId("instrument-heading")).toContainText("SPY");
  const box = page.getByRole("combobox", { name: "종목 검색" });
  await box.click();
  const options = page.getByRole("listbox", { name: "지원 종목" }).getByRole("option");
  await expect(options).toHaveCount(tickers.length);
  for (const [i, t] of tickers.entries()) await expect(options.nth(i)).toHaveAttribute("data-ticker", t);
  const example = tickers.find((t) => t !== "SPY") ?? "SPY";
  await expect(box).toHaveAttribute("placeholder", new RegExp(`예: ${example}`));
  await box.press("Escape");
  await page.getByRole("button", { name: "종목정보" }).click();
  await expect(page.getByTestId("instrument-info")).toContainText(`현재 지원 종목은 ${tickers.join(", ")}입니다`);
  for (const off of KNOWN.filter((t) => !tickers.includes(t))) {
    await page.goto(`/service?ticker=${off}`);
    await expect(page).toHaveURL("/service");
    await expect(page.getByTestId("ticker-notice")).toContainText(`'${off}'은(는) 지원하지 않는 종목`);
    await expect(page.getByTestId("ticker-notice")).toContainText(tickers.join(", "));
    await expect(page.getByTestId("instrument-heading")).toContainText("SPY");
  }
});
