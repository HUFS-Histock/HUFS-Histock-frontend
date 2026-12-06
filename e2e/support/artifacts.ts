import type { Page } from "@playwright/test";

/**
 * 테스트 화면 파일(스크린샷·trace·영상)은 기본으로 남기지 않는다(Phase 15). 화면 검증은 DOM·레이아웃 단언으로 하고,
 * 화면 파일은 사람이 볼 참고 자료일 뿐 단언에 쓰지 않으므로 건너뛰어도 검증 조건은 같다.
 * - HISTOCK_E2E_ARTIFACTS=1: 시세 없는(PRICE_PROVIDER=none) 백엔드로 디버깅할 때만 켠다 → spec이 직접 찍는 화면·실패 캡처·trace.
 * - HISTOCK_REAL_PRICES 또는 HISTOCK_E2E_NO_ARTIFACTS가 있으면 위 값과 상관없이 끈다.
 * - 켜져 있어도 화면에 실제 시세(data-status="api")가 그려져 있으면 그 화면은 저장하지 않는다(실제 시세 화면 파일 금지).
 * (playwright.config.ts의 실패 캡처·trace도 같은 규칙을 쓴다.)
 */
export const ARTIFACTS = !!process.env.HISTOCK_E2E_ARTIFACTS && !process.env.HISTOCK_REAL_PRICES && !process.env.HISTOCK_E2E_NO_ARTIFACTS;

export async function saveShot(page: Page, options: NonNullable<Parameters<Page["screenshot"]>[0]>): Promise<void> {
  if (!ARTIFACTS) return;
  if (await page.locator('[data-testid="price-source"][data-status="api"]').count()) return;
  await page.screenshot(options);
}
