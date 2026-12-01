import type { Analysis, Case, Feature } from "../../lib/api.ts";
import { percent } from "../../lib/format.ts";

/**
 * E06 분석 근거 해석 유틸. 값은 모두 API가 준 그대로 쓰며, 확률·유사도를 새로 계산하지 않는다.
 */

// ── 유사도 점수 분해 ───────────────────────────────────────────────

/** 코사인 유사도(−1~1)는 확률이 아니므로 백분율로 바꾸지 않고 부호 있는 점수로 표시한다. */
export const scoreText = (v: number | null): string =>
  v === null ? "—" : `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(3)}`;

export type ScoreRole = "used" | "reference" | "unknown";
export type SimilarityParts = {
  final: number;
  stats: number | null;
  pattern: number | null;
  /** 최종 점수에 각 구성 점수가 어떻게 쓰였는지(AI search/engine.py의 방식 정의 기준). */
  statsRole: ScoreRole;
  patternRole: ScoreRole;
};
export function similarityParts(method: string, c: Case): SimilarityParts {
  const roles: Record<string, [ScoreRole, ScoreRole]> = {
    hybrid: ["used", "used"],
    e7_cnn: ["reference", "used"],
    summary: ["used", "reference"],
  };
  const [statsRole, patternRole] = roles[method] ?? ["unknown", "unknown"];
  return {
    final: c.similarity,
    stats: c.similarity_stats,
    pattern: c.similarity_pattern,
    statsRole,
    patternRole,
  };
}
export function methodExplanation(method: string): string {
  switch (method) {
    case "hybrid":
      return "최종 유사도는 통계 요약(B2) 점수와 CNN 패턴(E7) 점수를 함께 반영한 값입니다.";
    case "e7_cnn":
      return "최종 유사도는 CNN 패턴(E7) 점수입니다. 통계 요약(B2) 점수는 비교를 위한 참고값입니다.";
    case "summary":
      return "최종 유사도는 통계 요약(B2) 점수입니다. CNN 패턴(E7) 점수는 비교를 위한 참고값입니다.";
    default:
      return "이 분석 방식의 점수 구성 정보가 없습니다. 아래 서버 설명을 참고하세요.";
  }
}
export const roleText: Record<ScoreRole, string> = {
  used: "반영",
  reference: "참고",
  unknown: "구성 미확인",
};
/** 가운데 0 기준 막대(−1~1): 왼쪽 위치와 너비를 백분율로 돌려준다. */
export function divergingBar(v: number): { left: number; width: number } {
  const clamped = Math.max(-1, Math.min(1, v));
  return clamped < 0
    ? { left: 50 + clamped * 50, width: -clamped * 50 }
    : { left: 50, width: clamped * 50 };
}

// ── 급락 확률 산출 근거 ───────────────────────────────────────────

export type CrashBasis = {
  final: number | null;
  harx: number | null;
  cases: number | null;
  model: string | null;
  /**
   * combined: HAR-X와 사례 추정을 결합(AI가 보고한 crash_prob_model 적용)
   * cases-only: HAR-X가 없어 사례 추정만 사용(AI 엔진은 HAR-X 불가 시 사례값을 최종값으로 씀)
   * unknown: 구성 요소가 제공되지 않음
   */
  mode: "combined" | "cases-only" | "unknown";
};
/**
 * HAR-X가 없는 이유. AI(src/search/engine.py SearchEngine.har)는 질의일까지 결과가 확정된 학습 표본이
 * 252거래일 미만이면(데이터 시작 후 약 1년) 변동성·급락 확률 HAR-X 값을 모두 null로 보낸다.
 * 두 값이 함께 비어 있을 때만 이 이유로 안내하고, 한쪽만 비면 사유를 단정하지 않는다.
 */
export const HARX_HISTORY_NOTE = "이 날짜는 HAR-X 학습 이력(252거래일)이 부족해 HAR-X 추정이 없습니다.";
export type HarxAvailability = "available" | "insufficient-history" | "unknown";
export function volatilityAvailability(risk: Analysis["risk"]): HarxAvailability {
  if (risk.fwd_vol_20d !== null) return "available";
  return risk.crash_prob_harx === null ? "insufficient-history" : "unknown";
}

export function crashBasis(risk: Analysis["risk"]): CrashBasis {
  const mode =
    risk.crash_prob_harx !== null
      ? "combined"
      : risk.crash_prob_cases !== null
        ? "cases-only"
        : "unknown";
  return {
    final: risk.crash_prob,
    harx: risk.crash_prob_harx,
    cases: risk.crash_prob_cases,
    model: risk.crash_prob_model,
    mode,
  };
}

// ── 현재·과거 지표 비교 ───────────────────────────────────────────

/** AI 설명 규칙(src/search/explain.py SIMILAR_SD, DIFFERENT_SD)과 같은 기준. */
export const SIMILAR_SD = 0.5;
export const DIFFERENT_SD = 1.0;
export type Grade = "similar" | "neutral" | "different";
/** diff_sd가 없으면 판단하지 않는다(null). 경계는 AI와 같다: < 0.5 비슷, > 1.0 다름. */
export function similarityGrade(diff: number | null): Grade | null {
  if (diff === null) return null;
  if (diff < SIMILAR_SD) return "similar";
  if (diff > DIFFERENT_SD) return "different";
  return "neutral";
}
export const gradeText: Record<Grade, string> = {
  similar: "비슷",
  neutral: "중간",
  different: "다름",
};
/** 표준화 차이 막대의 최대 눈금(σ). 넘는 값은 끝에 고정하고 숫자는 그대로 표시한다. */
export const DIFF_SCALE_MAX = 3;
export const diffBarWidth = (diff: number): number =>
  (Math.min(diff, DIFF_SCALE_MAX) / DIFF_SCALE_MAX) * 100;
export const sigmaText = (diff: number | null): string =>
  diff === null ? "—" : `${diff.toFixed(2)}σ`;

const signed = (v: number, digits: number, unit: string) =>
  `${v < 0 ? "−" : v > 0 ? "+" : ""}${Math.abs(v).toFixed(digits)}${unit}`;
const plain = (v: number, digits: number, unit = "") =>
  `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}${unit}`;

/** 지표별 단위(AI features/build.py, search/explain.py 정의 기준). */
const FEATURE_FORMAT: Record<string, { hint?: string; format: (v: number) => string }> = {
  vix: { hint: "지수", format: (v) => plain(v, 1) },
  rv20: { hint: "연율화", format: (v) => percent(v) },
  ret20: { format: (v) => percent(v, true) },
  dd: { format: (v) => percent(v) },
  vix_ratio: { hint: "VIX ÷ VIX3M", format: (v) => plain(v, 2) },
  dgs2: { hint: "연 %", format: (v) => plain(v, 2, "%") },
  term: { hint: "10년 − 2년", format: (v) => signed(v, 2, "%p") },
  cpi: { hint: "전년 대비", format: (v) => plain(v, 1, "%") },
};
export function featureValue(key: string, v: number | null): string {
  if (v === null) return "미제공";
  return FEATURE_FORMAT[key]?.format(v) ?? plain(v, 2);
}
export const featureHint = (key: string): string | null =>
  FEATURE_FORMAT[key]?.hint ?? null;

export type FeatureRow = Feature & { grade: Grade | null; inSummary: "similar" | "different" | null };
export function featureRows(c: Case): FeatureRow[] {
  return (c.features ?? []).map((f) => ({
    ...f,
    grade: similarityGrade(f.diff_sd),
    inSummary: c.similar.includes(f.key)
      ? "similar"
      : c.different.includes(f.key)
        ? "different"
        : null,
  }));
}
