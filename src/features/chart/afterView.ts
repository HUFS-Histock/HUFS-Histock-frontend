import type { AfterPath, Case } from "../../lib/api.ts";
import type { ChartAfter } from "./Chart.tsx";

/**
 * 기준일(D0) 이후 구간 표시 규칙. React와 분리해 단위 테스트한다.
 *
 * - 이후 구간은 설명·시각화 전용이다. 과거 사례는 질의일 전에 끝난 실제 결과이고, 현재(질의일)는 데이터 마지막 날까지
 *   관측된 만큼만 그린다. 관측 전 칸은 비워 두고 '관측 전'으로 표시한다(값을 만들거나 예측처럼 보이게 하지 않음).
 * - Top 5 이후 흐름 비교는 AI 누적 수익률(path_after)만 쓴다 → 시세 API가 꺼진 운영 환경에서도 같은 화면이다.
 */

/** chart.afterFor가 주는 값(usePriceData.AfterView)과 같은 모양. 순환 참조를 피하려고 여기서 다시 적는다. */
export type AfterSource = {
  path: AfterPath;
  returns: number[] | null;
  candles: ChartAfter["candles"];
  issue: "ai" | "prices" | null;
};

/** 이후 구간 상태: complete(모두 관측) · partial(일부 관측, 나머지 미확정) · pending(관측 전). */
export function afterState(path: AfterPath): "complete" | "partial" | "pending" {
  return path.observed >= path.horizon ? "complete" : path.observed > 0 ? "partial" : "pending";
}

/** 차트에 넘길 이후 구간. role: past = 과거 사례(항상 관측 완료), current = 질의일. */
export function chartAfter(source: AfterSource | null, role: "past" | "current"): ChartAfter | null {
  if (!source) return null;
  const { path } = source;
  const state = afterState(path);
  const label =
    source.returns === null
      ? `이후 ${path.horizon}거래일 · 흐름 미표시(데이터 불일치)`
      : role === "past"
        ? `이후 ${path.horizon}거래일 · 실제 결과`
        : state === "complete"
          ? `이후 ${path.horizon}거래일 · 실제 결과(관측 완료)`
          : state === "partial"
            ? `이후 ${path.observed}/${path.horizon}거래일 관측`
            : `이후 ${path.horizon}거래일`;
  return {
    horizon: path.horizon,
    dates: path.dates,
    returns: source.returns,
    candles: source.candles,
    label,
    pendingLabel: state === "pending" ? "관측 전 · 아직 알 수 없는 구간" : "미확정 · 관측 전",
  };
}

/** 분할 비교의 현재 쪽 설명 문구. */
export function currentAfterText(path: AfterPath | null): string | null {
  if (!path) return null;
  const state = afterState(path);
  if (state === "complete") return `현재 기준일 이후 ${path.horizon}거래일은 이미 관측된 실제 결과입니다.`;
  if (state === "partial")
    return `현재 기준일 이후 ${path.observed}거래일만 관측됐어요(${path.dates[path.observed - 1]}까지). 나머지 ${path.horizon - path.observed}거래일은 미확정입니다.`;
  return `현재 기준일 이후 ${path.horizon}거래일은 아직 관측 전이라 비워 둡니다. 예측값을 그리지 않아요.`;
}

/** Top 5 이후 흐름 색(검증한 범주형 5색, 순위 칸에 고정 — 표시를 꺼도 남은 사례 색은 바뀌지 않는다). */
export const CASE_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"] as const;

export type FlowSeries = {
  rank: number;
  date: string;
  color: string;
  similarity: number;
  /** D0(=0)부터 D+observed까지. AI 결과값과 맞지 않거나 이후 흐름이 없으면 null(선 없음, 숫자만). */
  values: number[] | null;
  finalReturn: number | null;
  maxDrawdown: number | null;
};

/** Top 5 사례별 이후 흐름(D0 = 0). afterFor는 AI 자체 대조를 통과한 경우에만 returns를 준다. */
export function flowSeries(cases: Case[], afterFor: (date: string) => AfterSource | null): FlowSeries[] {
  return cases.map((c, i) => {
    const returns = afterFor(c.date)?.returns ?? null;
    return {
      rank: i + 1,
      date: c.date,
      color: CASE_COLORS[i % CASE_COLORS.length],
      similarity: c.similarity,
      values: returns && returns.length ? [0, ...returns] : null,
      finalReturn: c.fwd_return_20d,
      maxDrawdown: c.fwd_max_drawdown_20d,
    };
  });
}

/** 날짜(D+k)별 중앙값. 그 칸에 값이 있는 사례만 쓴다. 사례가 하나도 없으면 null. */
export function medianPath(series: number[][]): (number | null)[] {
  const length = Math.max(0, ...series.map((s) => s.length));
  return Array.from({ length }, (_, k) => {
    const v = series.flatMap((s) => (k < s.length ? [s[k]] : [])).sort((a, b) => a - b);
    if (!v.length) return null;
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  });
}

/** 0%를 포함하는 보기 좋은 눈금(1·2·2.5·5·10%p 간격, 4~6칸). 양 끝 눈금이 축 범위가 된다. */
export function niceTicks(lo: number, hi: number): number[] {
  const low = Math.min(lo, 0), high = Math.max(hi, 0);
  const span = Math.max(high - low, 0.01);
  const step = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5].find((s) => span / s <= 5) ?? 1;
  // 눈금 배수에 딱 맞는 끝값(0% 등)은 한 칸 더 넓히지 않는다(부동소수 오차만 흡수).
  const first = Math.floor(low / step + 1e-9) * step, last = Math.ceil(high / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = first; v <= last + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return ticks;
}
