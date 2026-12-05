import type { Health, InputObservation, InputsAsOf } from "../../lib/api.ts";

/**
 * 데이터 신뢰성 안내 문구(홈·분석 화면 공용). 값은 모두 서버가 준 그대로 쓴다.
 * - 갱신 보류·입력이 오래됨·SPY 데이터 지연은 경고, 수집 일부 실패(허용 범위 안 직전 값으로 반영)는 안내
 * - 정상 게시 지연(마지막 거래일만 VIX·금리 직전 관측값)은 경고가 아니라 관측일 설명으로 보여 준다(observationNote)
 */
export type QualityNotice = {
  kind: "held" | "degraded" | "stale" | "partial";
  level: "warning" | "info";
  title: string;
  body: string;
  details: string[];
};

/** "2026-12-05T08:31:00" → "2026-12-05 08:31" (서버 시각 그대로). */
export const timeText = (value: string | null): string | null => (value ? value.slice(0, 16).replace("T", " ") : null);

const label = (key: string, series: InputObservation[]): string =>
  key === "cpi" ? "물가(CPI)" : series.find((s) => s.key === key)?.label ?? key;

export function qualityNotice(health: Health | null): QualityNotice | null {
  if (!health) return null;
  const q = health.data_quality;
  if (q?.status === "held") {
    const attempt = timeText(q.last_attempt_at);
    return {
      kind: "held",
      level: "warning",
      title: "최신 데이터 갱신 보류",
      body:
        `새 데이터가 신뢰성 검증을 통과하지 못해 마지막 정상 데이터(${q.active_data_date ?? health.date_end})로 분석합니다.` +
        (q.candidate_data_date ? ` 보류된 데이터 ${q.candidate_data_date}.` : "") +
        (attempt ? ` 마지막 시도 ${attempt}(서버 시각).` : ""),
      details: q.reasons.slice(0, 3).map((r) => r.message),
    };
  }
  if (q?.status === "degraded") {
    const inputs = q.stale_inputs.map((k) => label(k, q.series));
    return {
      kind: "degraded",
      level: "warning",
      title: "일부 경제 지표가 오래됨",
      body: inputs.length
        ? `분석에 쓴 ${inputs.join("·")} 값이 허용 지연보다 오래되었습니다. 결과를 참고용으로만 봐 주세요.`
        : "분석에 쓴 일부 입력이 모델 학습 조건과 다릅니다. 결과를 참고용으로만 봐 주세요.",
      details: q.cpi && q.cpi.matches_training === false ? [`물가(CPI) 출처 ${q.cpi.source ?? "알 수 없음"}: 최초 발표값이 아님`] : [],
    };
  }
  if (health.stale)
    return {
      kind: "stale",
      level: "warning",
      title: "데이터 갱신 지연",
      body: `${health.data_date} 기준 (${health.business_days_behind}거래일 지연). 오늘 시세를 반영한 분석이 아닙니다.`,
      details: [],
    };
  if (q?.update_result === "partial")
    return {
      kind: "partial",
      level: "info",
      title: "일부 지표 수집 실패",
      body: "마지막 갱신에서 일부 지표를 받지 못해, 허용 범위 안의 직전 관측값으로 분석했습니다.",
      details: q.reasons.slice(0, 2).map((r) => r.message),
    };
  return null;
}

export type ObservationNote = { level: "info" | "warning"; text: string; late: string[] };

/**
 * 기준일에 그날 값이 아닌 직전 관측값을 쓴 지표 안내. 같은 관측일끼리 묶는다(예: "VIX·VIX3M 2026-12-02").
 * 허용 지연 안이면 정상 게시 지연(안내), 넘으면 경고. 모두 그날 값이면 null.
 */
export function observationNote(asof: InputsAsOf | null): ObservationNote | null {
  if (!asof) return null;
  const late = asof.series.filter((s) => s.status === "missing" || (s.obs_date !== null && s.obs_date !== asof.date));
  if (!late.length) return null;
  const groups = new Map<string, string[]>();
  for (const s of late) {
    const when = s.obs_date ?? "값 없음";
    groups.set(when, [...(groups.get(when) ?? []), s.label]);
  }
  const parts = [...groups].map(([when, labels]) => `${labels.join("·")} ${when}`);
  const bad = late.some((s) => s.status === "stale" || s.status === "missing");
  return {
    level: bad ? "warning" : "info",
    text: bad
      ? `${parts.join(" · ")} 관측값 사용 — 허용 지연을 넘은 값이 있습니다.`
      : `${parts.join(" · ")} 관측값 사용 (정상 게시 지연: FRED에 다음 날 게시되어 ${asof.date} 값이 아직 없음)`,
    late: late.map((s) => s.key),
  };
}

/** 지표 키의 실제 관측일이 기준일과 다를 때만 그 날짜(물가는 발표일이라 항상 따로 표시하지 않음). */
export function featureObsDate(asof: InputsAsOf | null, key: string): string | null {
  const obs = asof?.features[key] ?? null;
  return key !== "cpi" && obs && obs !== asof?.date ? obs : null;
}
