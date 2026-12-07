import { test, expect } from "./support/test";
import type { Page } from "@playwright/test";

/**
 * 홈·이용 가이드·분석 방법 화면 전환(팀원 구현 1cdef71 복구).
 * - 지원 브라우저: React ViewTransition이 document.startViewTransition으로 본문(main)만 위아래(page-rise) 전환한다. 좌우 이동은 없다.
 * - 미지원 브라우저: main을 경로마다 새로 만들어 CSS 진입 애니메이션(page-appear)을 재생한다.
 * 전환은 브라우저가 실제로 시작한 View Transition을 init script로 기록해 확인한다(고정 대기 없음).
 */
type Rec = {
  path: string; header0: number | null; readyMs?: number; finMs?: number; readyErr?: string;
  anims?: string[]; scroll?: number; header?: number | null; overflow?: boolean; topDate?: string | null;
  root?: string; heading?: string | null; transforms?: string[];
};

function probe() {
  const w = window as unknown as { __vt: Rec[]; __anim: string[] };
  w.__vt = [];
  w.__anim = [];
  document.addEventListener("animationstart", (e) => {
    const t = e.target as HTMLElement;
    w.__anim.push(`${t.id || t.className}:${e.animationName}`);
  }, true);
  const orig = Document.prototype.startViewTransition;
  if (typeof orig !== "function") return;
  Document.prototype.startViewTransition = function (this: Document, arg: never) {
    const t0 = performance.now();
    const header = () => document.querySelector(".site-header")?.getBoundingClientRect().top ?? null;
    const rec: Rec = { path: location.pathname, header0: header() };
    w.__vt.push(rec);
    const t = orig.call(this, arg);
    t.ready.then(() => {
      rec.readyMs = Math.round(performance.now() - t0);
      rec.anims = document.getAnimations()
        .filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement)
        .map((a) => `${(a.effect as KeyframeEffect).pseudoElement}|${(a as CSSAnimation).animationName}|${a.effect!.getTiming().duration}`);
      rec.transforms = document.getAnimations()
        .filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement)
        .flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().map((k) => String(k.transform ?? "")).filter(Boolean));
      rec.scroll = scrollY;
      rec.header = header();
      rec.overflow = document.documentElement.scrollWidth > innerWidth;
      rec.topDate = document.querySelector('[data-testid="home-top-date"]')?.textContent ?? null;
      rec.root = getComputedStyle(document.documentElement).viewTransitionName;
      rec.heading = document.querySelector("#main h1, #main h2")?.textContent ?? null;
    }, (e: unknown) => { rec.readyErr = String((e as Error)?.name ?? e); });
    t.finished.then(() => { rec.finMs = Math.round(performance.now() - t0); });
    return t;
  };
}

function track(page: Page) {
  const counts = { health: 0, methods: 0, search: 0 };
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname;
    if (p.endsWith("/analysis/health")) counts.health++;
    else if (p.endsWith("/analysis/methods")) counts.methods++;
    else if (p.endsWith("/analysis/search")) counts.search++;
  });
  return counts;
}
const records = (page: Page) => page.evaluate(() => (window as unknown as { __vt: Rec[] }).__vt);
const animations = (page: Page) => page.evaluate(() => (window as unknown as { __anim: string[] }).__anim);
/** n번째 전환이 끝날 때까지 기다리고 그 기록을 돌려준다. */
async function transition(page: Page, n: number): Promise<Rec> {
  await expect.poll(async () => (await records(page)).filter((r) => r.finMs !== undefined).length, { message: `전환 ${n}개 완료` }).toBeGreaterThanOrEqual(n);
  return (await records(page))[n - 1];
}
/** 본문 하나만 위아래로 움직였는지(머리글·메뉴·바닥글·문서 전체는 움직이지 않음, 좌우 이동 없음). */
function expectBodySlide(rec: Rec) {
  expect(rec.readyErr, "전환이 건너뛰어지지 않음").toBeUndefined();
  expect(rec.root, "문서 전체는 전환 대상이 아님").toBe("none");
  const names = new Set((rec.anims ?? []).map((a) => /\((.+)\)/.exec(a)?.[1]));
  expect(names.size, `움직인 영역 하나: ${rec.anims}`).toBe(1);
  expect(rec.anims).toEqual(expect.arrayContaining([
    expect.stringMatching(/^::view-transition-old\(.+\)\|page-rise-out\|240$/),
    expect.stringMatching(/^::view-transition-new\(.+\)\|page-appear\|380$/),
  ]));
  expect(rec.overflow, "전환 중 가로 넘침 없음").toBe(false);
  expect(rec.transforms?.length, "이동 키프레임이 있다").toBeGreaterThan(0);
  for (const t of rec.transforms ?? []) expect(t, "위아래로만 움직인다(좌우 이동 없음)").toMatch(/^(translateY\(-?\d+px\)|none)$/);
}
const nav = (page: Page) => page.getByRole("navigation", { name: "주 메뉴" });
async function homeLoaded(page: Page) {
  await expect(page.getByTestId("home-top-date")).not.toHaveText("—");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(probe);
});

test("menu moves between home, guide and method slide only the page body and keep the latest analysis", async ({ page }) => {
  const counts = track(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/");
  await homeLoaded(page);
  const top = await page.getByTestId("home-top-date").textContent();

  await nav(page).getByRole("link", { name: "이용 가이드" }).click();
  await expect(page).toHaveURL("/guide");
  const toGuide = await transition(page, 1);
  expectBodySlide(toGuide);
  expect(toGuide.header, "머리글 위치 그대로").toBe(toGuide.header0);
  expect(toGuide.heading, "전환 시작 때 새 본문이 이미 그려져 있다").toBeTruthy();

  // 키보드로도 같은 전환: 메뉴 링크에 포커스하고 Enter. 머리글은 본문 밖이라 포커스가 메뉴에 남는다.
  await nav(page).getByRole("link", { name: "분석 방법" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/method");
  expectBodySlide(await transition(page, 2));
  await expect(nav(page).getByRole("link", { name: "분석 방법" })).toBeFocused();

  await nav(page).getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL("/");
  const toHome = await transition(page, 3);
  expectBodySlide(toHome);
  expect(toHome.topDate, "다시 들어온 홈은 빈 카드가 아니라 캐시된 최신 분석으로 들어온다").toBe(top);
  await expect(page.getByTestId("home-top-date")).toHaveText(top!);
  expect(counts, "화면을 오가도 같은 요청을 다시 보내지 않는다").toEqual({ health: 1, methods: 1, search: 1 });
  expect(await page.locator("#main").count()).toBe(1);
  expect(errors).toEqual([]);
  test.info().annotations.push({ type: "transition-ms", description: JSON.stringify([toGuide, toHome].map((r) => [r.readyMs, r.finMs])) });
});

test("links start the new page at the top; back and forward switch at once and keep the analysis", async ({ page }) => {
  const counts = track(page);
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/");
  await homeLoaded(page);
  const top = await page.getByTestId("home-top-date").textContent();
  await page.evaluate(() => scrollTo(0, 600));
  // 화면 아래쪽의 링크(홈 오른쪽 '분석 방법')로 이동: 새 본문은 맨 위에서 찍힌다(전환이 끝난 뒤 튀지 않음).
  await page.getByRole("link", { name: /^분석 방법/ }).last().click();
  await expect(page).toHaveURL("/method");
  const forward = await transition(page, 1);
  expectBodySlide(forward);
  expect(forward.scroll, "새 본문은 맨 위에서 시작").toBe(0);

  // 뒤로·앞으로: React는 브라우저 스크롤 복원을 위해 popstate 갱신을 바로(동기) 반영하므로 슬라이드 없이 바뀐다.
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("home-top-date")).toHaveText(top!);
  await page.goForward();
  await expect(page).toHaveURL("/method");
  await expect(page.locator("#main h1")).toHaveText("분석 방법");
  await page.goBack();
  await expect(page.getByTestId("home-top-date")).toHaveText(top!);
  expect((await records(page)).length, "뒤로·앞으로는 전환을 시작하지 않는다").toBe(1);
  expect(await page.locator("#main").count()).toBe(1);
  expect(counts).toEqual({ health: 1, methods: 1, search: 1 });
});

test("rapid menu changes end on the last page with no stuck transition", async ({ page }) => {
  const counts = track(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/");
  await homeLoaded(page);
  await page.evaluate(() => { (window as unknown as { __sameDocument: boolean }).__sameDocument = true; });
  // 전환이 진행 중일 때 다음 메뉴를 누른다(프레임 하나씩 간격). 마지막은 이용 가이드.
  await page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    for (const href of ["/guide", "/method", "/", "/method", "/guide"]) {
      document.querySelector<HTMLAnchorElement>(`nav[aria-label="주 메뉴"] a[href="${href}"]`)!.click();
      await frame();
    }
  });
  await expect(page).toHaveURL("/guide");
  await expect(page.locator("#main .guide-page")).toBeVisible();
  // 시작된 전환이 모두 끝나고 남은 전환 애니메이션이 없다.
  await expect.poll(async () => (await records(page)).every((r) => r.finMs !== undefined)).toBe(true);
  // 건너뛴 전환의 애니메이션 객체가 finished 상태로 남을 수 있어, 실행 중인 전환과 화면을 덮는 전환 층이 없는지를 본다.
  await expect.poll(() => page.evaluate(() => ({
    running: document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement && a.playState !== "finished").length,
    active: "activeViewTransition" in document ? (document as Document & { activeViewTransition: unknown }).activeViewTransition !== null : false,
    hit: document.elementFromPoint(40, 100)?.closest('nav[aria-label="주 메뉴"]') !== null,
  }))).toEqual({ running: 0, active: false, hit: true });
  expect(await page.locator("#main").count()).toBe(1);
  expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument), "페이지를 새로 열지 않는다").toBe(true);
  await nav(page).getByRole("link", { name: "홈", exact: true }).click();
  await homeLoaded(page);
  expect(counts).toEqual({ health: 1, methods: 1, search: 1 });
  expect(errors).toEqual([]);
});

test("Ctrl/Command and Shift clicks keep the browser's own new tab/window behavior", async ({ page, context }) => {
  await page.goto("/");
  await homeLoaded(page);
  await page.evaluate(() => { (window as unknown as { __sameDocument: boolean }).__sameDocument = true; });
  const link = nav(page).getByRole("link", { name: "이용 가이드" });
  for (const modifier of ["ControlOrMeta", "Shift"] as const) {
    const opened = context.waitForEvent("page");
    await link.click({ modifiers: [modifier] });
    const other = await opened;
    await expect(other, `${modifier} 클릭은 새 탭·창에서 연다`).toHaveURL(/\/guide$/);
    await other.close();
    await expect(page, "현재 화면은 그대로").toHaveURL(/\/$/);
  }
  expect(await records(page), "현재 화면에서는 전환이 일어나지 않는다").toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);
  await expect(page.getByTestId("home-top-date")).not.toHaveText("—");
});

test("a guide step linked from home is scrolled into view before the new page slides in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^04/ }).click();
  await expect(page).toHaveURL("/guide#indicators");
  const rec = await transition(page, 1);
  expectBodySlide(rec);
  expect(rec.scroll, "앵커 위치로 옮긴 뒤 새 본문을 찍는다").toBeGreaterThan(0);
  await expect(page.locator("section#indicators").getByText("STEP 05", { exact: true })).toBeInViewport(); // Phase 15-G: 가이드 5단계(위험 지표·데이터 상태 = 5단계)
});

test("phone width: the body slides without horizontal overflow or header movement", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await homeLoaded(page);
  for (const [i, name] of (["이용 가이드", "분석 방법", "홈"] as const).entries()) {
    await nav(page).getByRole("link", { name, exact: true }).click();
    const rec = await transition(page, i + 1);
    expectBodySlide(rec);
    expect(rec.header).toBe(rec.header0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the market analysis screen keeps its own behavior without a page transition", async ({ page }) => {
  await page.goto("/");
  await homeLoaded(page);
  const before = (await animations(page)).length;
  await nav(page).getByRole("link", { name: "시장 분석" }).click();
  await expect(page).toHaveURL("/service");
  await expect(page.getByRole("button", { name: /보조지표/ }).first()).toBeVisible();
  expect((await animations(page)).slice(before).filter((a) => a.includes("page-")), "분석 화면에는 진입·슬라이드 애니메이션이 없다").toEqual([]);
  await nav(page).getByRole("link", { name: "홈", exact: true }).click();
  await homeLoaded(page);
  expect(await records(page), "분석 화면을 오갈 때는 전환을 시작하지 않는다").toEqual([]);
});

test.describe("browsers without View Transitions", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      delete (Document.prototype as Partial<Document>).startViewTransition;
    });
  });

  test("replay the CSS entrance animation on the new body and keep the analysis and request counts", async ({ page }) => {
    const counts = track(page);
    await page.goto("/");
    await homeLoaded(page);
    const top = await page.getByTestId("home-top-date").textContent();
    await page.evaluate(() => { document.getElementById("main")!.dataset.mark = "old"; });
    const before = (await animations(page)).length;
    await nav(page).getByRole("link", { name: "이용 가이드" }).click();
    await expect(page).toHaveURL("/guide");
    await expect(page.locator("#main[data-mark]"), "본문(main)을 새로 만든다").toHaveCount(0);
    await expect.poll(async () => (await animations(page)).slice(before)).toContain("main:page-appear");
    await nav(page).getByRole("link", { name: "홈", exact: true }).click();
    await expect(page.getByTestId("home-top-date")).toHaveText(top!);
    // animationstart는 다음 프레임에 오므로 기다린다(처음 홈 + 이용 가이드 + 다시 홈).
    await expect.poll(async () => (await animations(page)).filter((a) => a === "main:page-appear").length).toBe(3);
    expect(await records(page)).toEqual([]);
    expect(counts).toEqual({ health: 1, methods: 1, search: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test.describe("reduced motion", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("supported browsers change pages without slide animations", async ({ page }) => {
    await page.goto("/");
    await homeLoaded(page);
    await nav(page).getByRole("link", { name: "이용 가이드" }).click();
    await expect(page).toHaveURL("/guide");
    const rec = await transition(page, 1);
    expect((rec.anims ?? []).filter((a) => a.includes("page-")), "전환 애니메이션 없음").toEqual([]);
    expect((await animations(page)).filter((a) => a.includes("page-")), "진입 애니메이션 없음").toEqual([]);
  });

  test("browsers without View Transitions change pages without the entrance animation", async ({ page }) => {
    await page.addInitScript(() => {
      delete (Document.prototype as Partial<Document>).startViewTransition;
    });
    await page.goto("/");
    await homeLoaded(page);
    await nav(page).getByRole("link", { name: "분석 방법" }).click();
    await expect(page).toHaveURL("/method");
    await expect(page.locator("#main")).toBeVisible();
    expect((await animations(page)).filter((a) => a.includes("page-"))).toEqual([]);
  });
});
