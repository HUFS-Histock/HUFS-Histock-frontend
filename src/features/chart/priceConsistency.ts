import type { AfterPath, Analysis, Candle } from "../../lib/api.ts";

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
 * 이후 구간(D0~D+20, 경로 + 최대낙폭)도 같은 값을 쓴다. 같은 실측(D0 5,495개): 중앙값 0.0001%p, p99 0.048%p,
 * 0.1%p 초과 23개는 모두 D0가 2015-07~08(이후 구간이 2015-08~09에 걸침), 이를 빼면 최대 0.040%p.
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

/**
 * 이후 구간(D0 다음 거래일부터) 대조.
 *
 * 1) AI 자체 일관성(afterMatchesOutcome): 끝까지 관측된 이후 흐름의 마지막 값과 최대낙폭이 같은 응답의
 *    20거래일 결과(fwd_return_20d·fwd_max_drawdown_20d, 질의일은 actual)와 같아야 한다. 같은 종가 구간에서 나온 값이라
 *    차이는 부동소수 오차뿐이다(OUTCOME_TOLERANCE). 다르면 그 이후 흐름을 그리지 않는다(숫자만 표시).
 * 2) 시세 일봉 대조(checkAfters): 일봉의 거래일이 AI 거래일과 하나라도 다르면(휴장일·누락·밀림) 불일치.
 *    같으면 날짜별 누적 수익률(D0 종가 대비)과 최대낙폭의 최대 차이가 PATH_TOLERANCE 이하여야 한다.
 *    불일치하면 그 이후 구간은 일봉 대신 AI 누적 수익률로 그린다. 값을 고쳐 맞추지 않는다.
 */
export const OUTCOME_TOLERANCE = 1e-6;

/** D0 종가(=0)부터 이어지는 누적 수익률 경로의 최대낙폭(소수, 0 이하). */
export function afterDrawdown(returns: number[]): number {
  let peak = 1, worst = 0;
  for (const r of returns) {
    const v = 1 + r;
    peak = Math.max(peak, v);
    worst = Math.min(worst, v / peak - 1);
  }
  return worst;
}

type OutcomeLike = { fwd_return_20d: number | null; fwd_max_drawdown_20d: number | null } | null;

/** 끝까지 관측된 이후 흐름이 20거래일 결과와 맞는가. 부분 관측이거나 결과값이 없으면 대조할 것이 없어 true. */
export function afterMatchesOutcome(after: AfterPath, outcome: OutcomeLike): boolean {
  if (after.observed < after.horizon || !after.observed) return true;
  if (!outcome || outcome.fwd_return_20d === null || outcome.fwd_max_drawdown_20d === null) return true;
  return (
    Math.abs(after.returns[after.observed - 1] - outcome.fwd_return_20d) <= OUTCOME_TOLERANCE &&
    Math.abs(afterDrawdown(after.returns) - outcome.fwd_max_drawdown_20d) <= OUTCOME_TOLERANCE
  );
}

export type AfterCheck = {
  date: string;
  /** 날짜별 누적 수익률·최대낙폭의 최대 차이. 거래일이 다르면 null. */
  maxDiff: number | null;
  ok: boolean;
  reason: "ok" | "dates" | "values";
};

/** D0 일봉과 이후 일봉을 AI 이후 흐름과 대조한다. */
export function afterDifference(base: Candle, next: Candle[], after: AfterPath, tolerance = PATH_TOLERANCE): Omit<AfterCheck, "date"> {
  if (next.length !== after.observed || next.some((c, k) => c.date !== after.dates[k]))
    return { maxDiff: null, ok: false, reason: "dates" };
  if (!(base.close > 0)) return { maxDiff: null, ok: false, reason: "values" };
  const returns = next.map((c) => c.close / base.close - 1);
  let max = Math.abs(afterDrawdown(returns) - afterDrawdown(after.returns));
  for (let k = 0; k < returns.length; k++) max = Math.max(max, Math.abs(returns[k] - after.returns[k]));
  if (!Number.isFinite(max)) return { maxDiff: null, ok: false, reason: "values" };
  return { maxDiff: max, ok: max <= tolerance, reason: max <= tolerance ? "ok" : "values" };
}

/**
 * 질의일(관측된 이후 구간이 있을 때)과 사례의 이후 구간을 대조한다.
 * following(d0, n)은 받아 둔 일봉에서 D0와 다음 n개를 준다(아직 받지 못했으면 null → 결과에 넣지 않음).
 */
export function checkAfters(
  result: Analysis | null,
  following: (d0: string, n: number) => { base: Candle; next: Candle[] } | null,
  tolerance = PATH_TOLERANCE,
): AfterCheck[] {
  if (!result) return [];
  const targets = [{ date: result.query.date, after: result.query.after }, ...result.cases.map((c) => ({ date: c.date, after: c.after }))];
  const checks: AfterCheck[] = [];
  for (const { date, after } of targets) {
    if (!after?.observed) continue;
    const found = following(date, after.observed);
    if (found) checks.push({ date, ...afterDifference(found.base, found.next, after, tolerance) });
  }
  return checks;
}
