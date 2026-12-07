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
 * closeOn(date): 합성 종가 하나. 주면 이후 흐름(path_after)도 맞춘다 — 거래일은 합성 달력(평일)의 D0 다음 거래일,
 *   수익률은 D0 종가 대비, 끝까지 관측된 구간은 같은 응답의 20거래일 결과(fwd_return_20d·fwd_max_drawdown_20d, 질의일은 actual)도
 *   합성 값으로 바꾼다(화면은 이후 흐름과 결과값이 다르면 흐름을 그리지 않는다). 관측 거래일 수(observed)는 실제 응답 그대로다.
 * mutate(body): 맞춘 뒤 응답을 더 바꿀 때(불일치 처리 검증 등).
 */
export function weekdaysAfter(d0: string, n: number): string[] {
  const dates: string[] = [];
  for (let t = Date.parse(d0) + 86400000; dates.length < n; t += 86400000) {
    const day = new Date(t).getUTCDay();
    if (day !== 0 && day !== 6) dates.push(new Date(t).toISOString().slice(0, 10));
  }
  return dates;
}
/** D0(=0)부터 이어지는 누적 수익률 경로의 최대낙폭. */
export function drawdown(returns: number[]): number {
  let peak = 1, worst = 0;
  for (const r of returns) {
    peak = Math.max(peak, 1 + r);
    worst = Math.min(worst, (1 + r) / peak - 1);
  }
  return worst;
}
export type After = { dates: string[]; spy_cum_return: number[]; observed: number; horizon: number };
type Outcome = { fwd_return_20d?: number | null; fwd_max_drawdown_20d?: number | null } | null;
/** 검색 응답 중 이 도구가 다루는 부분. */
export type SearchBody = {
  query: { date: string; path?: { spy_cum_return: number[] }; path_after?: After };
  cases: ({ date: string; fwd_return_20d?: number | null; fwd_max_drawdown_20d?: number | null;
    explain?: { path?: { spy_cum_return: number[] }; path_after?: After } })[];
  actual: Outcome;
};

export async function alignSearchPaths(
  page: Page,
  closesFor: (endDate: string) => number[],
  closeOn?: (date: string) => number,
  mutate?: (body: SearchBody) => void,
) {
  const toPath = (date: string) => {
    const closes = closesFor(date);
    return closes.map((v) => v / closes[0] - 1);
  };
  const alignAfter = (d0: string, after: After | undefined, outcome: Outcome) => {
    if (!closeOn || !after) return;
    after.dates = weekdaysAfter(d0, after.observed);
    const base = closeOn(d0);
    after.spy_cum_return = after.dates.map((d) => closeOn(d) / base - 1);
    if (outcome && after.observed && after.observed >= after.horizon) {
      outcome.fwd_return_20d = after.spy_cum_return[after.observed - 1];
      outcome.fwd_max_drawdown_20d = drawdown(after.spy_cum_return);
    }
  };
  const handler = async (route: Route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const body = (await response.json()) as SearchBody;
    if (body?.query?.path) body.query.path.spy_cum_return = toPath(body.query.date);
    if (body?.query) alignAfter(body.query.date, body.query.path_after, body.actual);
    for (const c of body?.cases ?? []) {
      if (c?.explain?.path) c.explain.path.spy_cum_return = toPath(c.date);
      alignAfter(c.date, c?.explain?.path_after, c);
    }
    mutate?.(body);
    return route.fulfill({ response, json: body });
  };
  await page.route("**/api/v1/analysis/search?**", handler);
  return () => page.unroute("**/api/v1/analysis/search?**", handler);
}
