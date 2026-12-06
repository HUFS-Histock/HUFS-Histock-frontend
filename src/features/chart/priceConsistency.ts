import type { Analysis, Candle } from "../../lib/api.ts";

/**
 * 외부 시세와 AI 분석 데이터의 일관성 확인.
 *
 * AI 응답의 `path`(질의일·사례일로 끝나는 20거래일 SPY 누적 수익률, AI 데이터의 수정 종가 기준)와
 * 시세 API 일봉으로 같은 날짜에서 끝나는 20거래일 누적 수익률을 계산해 비교한다.
 * - 절대 가격은 비교하지 않는다. 수정주가는 제공자마다 기준 시점(마지막 배당 반영 시점)이 달라 수준이 다를 수 있다.
 * - 수익률이 허용 오차보다 다르면(조정 방식 차이, 거래일 누락·밀림, 잘못된 값) 그 구간의 가격·거래량을 그리지 않고
 *   분석 데이터의 누적 수익률로 대신한다. 같은 분석 결과의 근거처럼 보이지 않게 하기 위해서다.
 */

/**
 * 20거래일 누적 수익률의 최대 허용 차이(소수, 0.001 = 0.1%p).
 * 근거(2026-12-06 Tiingo 수정주가 ↔ AI yfinance 수정주가 실측, 2005-01-03~2026-12-03 20거래일 창 5,496개, HANDOFF 0-8절):
 * - 정상 차이: 중앙값 0.00005%p, p99 0.048%p. 2015-06~12를 빼면 최대 0.040%p.
 * - 2015-08~09의 22개 창(0.4%)은 두 제공자의 종가 자체가 달라 0.10~0.21%p → 이 구간은 일봉 대신 누적 수익률로 표시된다.
 * - 배당 미반영 종가(Tiingo 원 종가)는 배당락이 낀 창에서 최소 0.247%p → 전부 걸러진다. 거래일 하루 밀림도 훨씬 크다.
 * 0.1%p는 정상 최대(0.04%p)와 배당 미반영 최소(0.247%p) 사이에서 양쪽에 약 2.5배 여유를 둔 값이다.
 * 한계: 두 제공자가 같은 방향으로 틀린 값은 잡지 못한다. 어느 쪽 종가가 맞는지도 판정하지 않는다(불일치 구간은 그리지 않을 뿐).
 */
export const PATH_TOLERANCE = 0.001;

export type WindowCheck = { date: string; maxDiff: number; ok: boolean };

/** 일봉 창(20개)과 AI 누적 수익률 경로의 최대 차이. 둘 중 하나가 없거나 길이가 다르면 null(대조 불가). */
export function pathDifference(candles: Candle[] | null, path: number[] | null): number | null {
  if (!candles || !path || candles.length !== path.length || candles.length < 2) return null;
  const base = candles[0].close;
  if (!(base > 0)) return null;
  let max = 0;
  for (let i = 0; i < candles.length; i++) {
    const diff = Math.abs(candles[i].close / base - 1 - path[i]);
    if (!Number.isFinite(diff)) return null;
    max = Math.max(max, diff);
  }
  return max;
}

/**
 * 분석 결과의 질의일·사례일 창을 대조한다. windowAt은 시세 API 일봉에서 endDate로 끝나는 20개 창(없으면 null)을 준다.
 * 대조할 수 없는 창(시세 없음, path 없음)은 결과에 넣지 않는다.
 */
export function checkWindows(
  result: Analysis | null,
  windowAt: (endDate: string) => Candle[] | null,
  tolerance = PATH_TOLERANCE,
): WindowCheck[] {
  if (!result) return [];
  const targets: { date: string; path: number[] | null }[] = [
    { date: result.query.date, path: result.query.path },
    ...result.cases.map((c) => ({ date: c.date, path: c.path })),
  ];
  const checks: WindowCheck[] = [];
  for (const { date, path } of targets) {
    const maxDiff = pathDifference(windowAt(date), path);
    if (maxDiff !== null) checks.push({ date, maxDiff, ok: maxDiff <= tolerance });
  }
  return checks;
}

/** "0.42%p" 형식(차이가 아주 작으면 소수 둘째 자리 미만을 "0.01%p 미만"으로). */
export function diffText(maxDiff: number): string {
  const points = maxDiff * 100;
  return points < 0.01 ? "0.01%p 미만" : `${points.toFixed(2)}%p`;
}
