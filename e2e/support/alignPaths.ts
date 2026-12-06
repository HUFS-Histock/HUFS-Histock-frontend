import type { Page, Route } from "@playwright/test";

/**
 * 합성 시세를 쓰는 E2E용: 실제 분석 응답(백엔드·AI)은 그대로 받되, 상대 흐름 설명(`query.path`, `cases[].explain.path`)의
 * SPY 누적 수익률만 합성 시세에서 계산한 값으로 바꾼다.
 *
 * 화면은 시세 일봉과 분석 데이터의 20거래일 수익률이 다르면 그 구간의 일봉을 그리지 않는다(priceConsistency.ts).
 * 합성 시세는 실제 시장 값이 아니므로, 합성 시세로 차트 기능을 검증하는 테스트는 분석 응답의 경로를 합성 시세와 맞춰야 한다.
 * 불일치 처리 자체는 이 함수를 쓰지 않는 별도 테스트(prices.spec.ts)에서 검증한다.
 *
 * closesFor(endDate): endDate로 끝나는 합성 종가 20개.
 */
export async function alignSearchPaths(page: Page, closesFor: (endDate: string) => number[]) {
  const toPath = (date: string) => {
    const closes = closesFor(date);
    return closes.map((v) => v / closes[0] - 1);
  };
  const handler = async (route: Route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const body = await response.json();
    if (body?.query?.path) body.query.path.spy_cum_return = toPath(body.query.date);
    for (const c of body?.cases ?? []) if (c?.explain?.path) c.explain.path.spy_cum_return = toPath(c.date);
    return route.fulfill({ response, json: body });
  };
  await page.route("**/api/v1/analysis/search?**", handler);
  return () => page.unroute("**/api/v1/analysis/search?**", handler);
}
