import { DEFAULT_TICKER, TICKER_PATTERN } from "./tickers.ts";
import type { TickerInfo, TickerList, VolIndexRef } from "./tickers.ts";
export type Outcome = {
  fwd_return_20d: number | null;
  fwd_vol_20d: number | null;
  fwd_max_drawdown_20d: number | null;
  crash: boolean | null;
};
/** cases[].explain.features 한 행: 현재·과거 지표 값과 표준화 차이(AI 설명 규칙). */
export type Feature = {
  key: string;
  label: string;
  query: number | null;
  case: number | null;
  /** |현재 − 과거| ÷ 질의일까지의 지표 표준편차. 기준 표준편차가 없으면 null. */
  diff_sd: number | null;
  text: string | null;
};
/**
 * 기준일(D0) 다음 거래일부터의 실제 종목 흐름(AI `path_after`, 설명·시각화 전용). 필드 이름(spy_cum_return)은 계약 호환용이며 선택 종목의 값이다.
 * - returns[k] = D+(k+1) 종가 ÷ D0 종가 − 1. D0는 넣지 않는다(직전 20일 path의 마지막 날과 겹치지 않음).
 * - dates: 실제 거래일(휴장일 제외). observed = dates.length ≤ horizon. observed < horizon이면 나머지는 아직 관측 전(미확정).
 * - 사례는 질의일까지 끝난 구간만 받는다(질의일보다 늦은 날이 있으면 형식 오류로 보고 null).
 * 이전 AI는 보내지 않는다(null) → 화면은 이후 구간을 그리지 않는다.
 */
export type AfterPath = { dates: string[]; returns: number[]; observed: number; horizon: number };
export type Case = Outcome & {
  date: string;
  similarity: number;
  path: number[] | null;
  /** explain.path_after: 사례일 이후 20거래일의 실제 흐름(질의일까지 관측 완료). */
  after: AfterPath | null;
  summary: string | null;
  /** 이하 설명용 선택 필드: 누락·null·형식 오류면 null(빈 배열)이고 핵심 분석은 유지된다. */
  vix: number | null;
  realized_vol_20d: number | null;
  /** explain.similarity_stats: B2 통계 요약 코사인 유사도(−1~1). */
  similarity_stats: number | null;
  /** explain.similarity_pattern: E7 CNN 패턴 코사인 유사도(−1~1). */
  similarity_pattern: number | null;
  features: Feature[] | null;
  similar: string[];
  different: string[];
};
export type InputStatus = "ok" | "delayed" | "stale" | "missing";
/** 지표 하나의 실제 관측일. lag·allowed는 분석 종목의 거래일 수(미국 휴장일 제외)로 센 지연과 허용 지연이다. */
export type InputObservation = {
  key: string;
  label: string;
  obs_date: string | null;
  lag: number | null;
  allowed: number | null;
  status: InputStatus;
};
/**
 * query.inputs_asof: 질의일에 실제로 쓰인 지표별 관측일. 마지막 거래일에는 VIX·금리가 FRED에 다음 날 게시되어
 * 직전 관측값일 수 있다(정상 게시 지연). 이전 AI는 보내지 않는다(null).
 */
export type InputsAsOf = {
  date: string;
  status: InputStatus;
  series: InputObservation[];
  /** 쓰인 CPI의 기준월(YYYY-MM)과 발표일. */
  cpi: { ref_month: string | null; release: string | null };
  /** 설명 기능 8개 지표 키 → 관측일. 종목 가격 기반 지표는 질의일, 물가는 발표일. */
  features: Record<string, string | null>;
};
export type DataQualityStatus = "ok" | "delayed" | "held" | "degraded" | "unknown";
export type UpdateResult = "success" | "partial" | "held" | "failed";
/**
 * health.data_quality: 서비스 가용성(status)과 따로 보는 데이터 신뢰성. 이전 백엔드·AI는 보내지 않는다(null).
 * held면 마지막 갱신이 검증에 실패해 보류되어, 분석은 마지막 정상 데이터(active_data_date)로 계속된다.
 */
export type DataQuality = {
  status: DataQualityStatus;
  active_data_date: string | null;
  update_result: UpdateResult | null;
  last_attempt_at: string | null;
  last_success_at: string | null;
  candidate_data_date: string | null;
  reasons: { code: string; message: string }[];
  stale_inputs: string[];
  series: InputObservation[];
  cpi: {
    status: InputStatus;
    source: string | null;
    matches_training: boolean | null;
    latest_release: string | null;
    used_release: string | null;
    used_ref_month: string | null;
    days_since_release: number | null;
  } | null;
};
/**
 * HAR-X 위험 추정이 쓴 변동성지수(Phase 15·16): SPY = VIX, QQQ·NVDA = VXN. CNN 입력 공포지수(query.vix, 미국 VIX)와 다를 수 있다.
 * 이전 AI는 보내지 않는다(null).
 */
export type VolIndex = { key: string; label: string; value: number | null; obs_date: string | null };
export type Analysis = {
  /** 분석 종목. 이전 AI는 보내지 않는다(null = 기본 종목 SPY 응답). 파서는 항상 채운다(선택 필드는 테스트용 객체 호환). */
  ticker?: string | null;
  query: {
    date: string;
    requested: string;
    path: number[] | null;
    /** query.path_after: 질의일 이후 데이터 마지막 날까지 관측된 흐름(최신 질의일은 observed 0). */
    after: AfterPath | null;
    /** 질의일에 쓰인 VIX(지수). 마지막 거래일에는 직전 관측값일 수 있다 → inputs_asof로 확인. */
    vix: number | null;
    /** 질의일까지 최근 20거래일 실현 변동성(연율화 소수). */
    realized_vol_20d: number | null;
    inputs_asof: InputsAsOf | null;
  };
  method: string;
  method_desc: string;
  cases: Case[];
  risk: {
    n_neighbors: number;
    fwd_vol_20d: number | null;
    fwd_vol_model: string;
    fwd_vol_20d_cases: number | null;
    crash_prob: number | null;
    crash_prob_base_rate: number | null;
    /** HAR-X 급락 확률. 학습 이력이 부족한 초기 날짜에는 null. */
    crash_prob_harx: number | null;
    /** 유사 사례(이웃) 기반 급락 확률. */
    crash_prob_cases: number | null;
    /** AI가 보고한 결합 방식 문자열(예: "0.75·HAR-X + 0.25·사례"). */
    crash_prob_model: string | null;
    fwd_return_20d_quantiles: {
      p10: number | null;
      p50: number | null;
      p90: number | null;
    };
    fwd_max_drawdown_20d_median: number | null;
    harx_vol_index?: VolIndex | null;
  };
  actual: Outcome | null;
  disclaimer: string;
};
export type Health = {
  /** 이 상태의 종목. 이전 백엔드는 보내지 않는다(null = SPY). 파서는 항상 채운다. */
  ticker?: string | null;
  status: string;
  date_start: string;
  date_end: string;
  data_date: string;
  stale: boolean;
  business_days_behind: number;
  data_quality: DataQuality | null;
};
export type Methods = { default: string; methods: Record<string, string> };
export type Candle = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};
export type Snapshot = {
  analysis: Analysis;
  prices: Candle[];
  source: string;
  dataDate: string;
};
/** 백엔드 시세 API(`/api/v1/prices`) 응답. AI 분석 응답과 별개의 일봉 OHLCV다. */
export type PriceSeries = {
  symbol: string;
  currency: string;
  interval: string;
  /** 제공자 식별자(예: tiingo). */
  source: string;
  /** 화면에 보여 줄 제공자 이름. */
  sourceName: string;
  /** 가격 조정 방식(예: split_dividend). */
  adjustment: string;
  adjustmentNote: string;
  /** 제공자 데이터의 마지막 거래일. AI 분석 기준일과 다를 수 있다. */
  dataDate: string;
  start: string;
  end: string;
  /** start 이전에 실제로 덧붙은 선행 거래일 수. */
  lookback: number;
  /** 백엔드가 제공자에서 데이터를 받은 시각(ISO 8601). */
  fetchedAt: string;
  /** true면 제공자 갱신에 실패해 fetchedAt 시각의 이전 데이터를 받은 것. */
  stale: boolean;
  /** 시세 이용 범위: internal(개발자 내부 검증용) | display(공개 표시 권한 확인). 이전 백엔드는 보내지 않는다(null). */
  licenseScope: string | null;
  candles: Candle[];
};
/** 백엔드 오류 응답의 HTTP 상태와 code를 함께 전달한다(메시지는 기존과 같다). */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  /** 서버가 Retry-After(초)로 알려 준 재시도 대기 시간. 없으면 null. */
  readonly retryAfter: number | null;
  constructor(message: string, status: number | null = null, code: string | null = null, retryAfter: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}
/** Retry-After 헤더(초 단위 정수)만 받는다. 1초~1시간 밖이거나 날짜 형식이면 무시한다. */
export function retryAfterSeconds(value: string | null): number | null {
  if (!value || !/^\d{1,4}$/.test(value.trim())) return null;
  const seconds = Number(value.trim());
  return seconds >= 1 && seconds <= 3600 ? seconds : null;
}

const invalid = () =>
  new Error("서버 응답 형식이 올바르지 않습니다. 다시 시도해 주세요.");
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw invalid();
  return value as Record<string, unknown>;
}
function string(value: unknown): string {
  if (typeof value !== "string") throw invalid();
  return value;
}
function number(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw invalid();
  return value;
}
function nullable(value: unknown): number | null {
  return value === null ? null : number(value);
}
function boolean(value: unknown): boolean {
  if (typeof value !== "boolean") throw invalid();
  return value;
}
export function date(value: unknown): string {
  const s = string(value);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    !Number.isFinite(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s
  )
    throw invalid();
  return s;
}
function probability(value: unknown): number | null {
  const n = nullable(value);
  if (n !== null && (n < 0 || n > 1)) throw invalid();
  return n;
}
function path(value: unknown): number[] | null {
  if (value === undefined || value === null) return null;
  const values = object(value).spy_cum_return;
  if (!Array.isArray(values) || values.length !== 20) throw invalid();
  return values.map((v) => {
    const n = number(v);
    if (n <= -1) throw invalid();
    return n;
  });
}
// 설명용 선택 필드는 실패 범위를 그 필드로 격리한다: 누락·null·형식 오류·범위 밖 값은 null로 두고
// (화면에는 "미제공"), 핵심 분석 필드의 엄격한 검증과 오류 처리는 그대로 유지한다.
function optionalNumber(value: unknown, min = -Infinity, max = Infinity): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
    ? value
    : null;
}
function optionalText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}
const COSINE_MIN = -1 - 1e-6,
  COSINE_MAX = 1 + 1e-6;
/**
 * path_after(선택 필드): 형식이 맞지 않으면 null(이후 구간을 그리지 않음)이고 핵심 분석은 유지한다.
 * anchor(D0)보다 늦고 오름차순인 거래일, 같은 길이의 수익률(−100% 초과), observed = 길이 ≤ horizon.
 * limit가 있으면 마지막 날이 limit 이하여야 한다(사례의 이후 구간이 질의일을 넘으면 질의 시점에 몰랐던 값).
 */
function afterPath(value: unknown, anchor: string, limit?: string): AfterPath | null {
  const v = record(value);
  if (!v || !Array.isArray(v.dates) || !Array.isArray(v.spy_cum_return)) return null;
  const horizon = optionalInt(v.horizon, 1, 250),
    observed = optionalInt(v.observed, 0, 250);
  const dates = v.dates.map(optionalDate),
    returns = v.spy_cum_return.map((r) => optionalNumber(r));
  if (horizon === null || observed === null || observed > horizon) return null;
  if (dates.length !== observed || returns.length !== observed) return null;
  let previous = anchor;
  for (let k = 0; k < observed; k++) {
    const d = dates[k], r = returns[k];
    if (d === null || d <= previous || r === null || r <= -1) return null;
    previous = d;
  }
  if (limit && observed && previous > limit) return null;
  return { dates: dates as string[], returns: returns as number[], observed, horizon };
}
function textList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}
function features(value: unknown): Feature[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.flatMap((item): Feature[] => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const f = item as Record<string, unknown>;
    const key = optionalText(f.key),
      label = optionalText(f.label);
    if (!key || !label) return [];
    return [
      {
        key,
        label,
        query: optionalNumber(f.query),
        case: optionalNumber(f.case),
        diff_sd: optionalNumber(f.diff_sd, 0),
        text: optionalText(f.text),
      },
    ];
  });
  return rows.length ? rows : null;
}
const INPUT_STATUSES = ["ok", "delayed", "stale", "missing"] as const;
const QUALITY_STATUSES = ["ok", "delayed", "held", "degraded", "unknown"] as const;
const UPDATE_RESULTS = ["success", "partial", "held", "failed"] as const;
function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
function optionalDate(value: unknown): string | null {
  try {
    return typeof value === "string" ? date(value) : null;
  } catch {
    return null;
  }
}
function optionalChoice<T extends string>(value: unknown, choices: readonly T[]): T | null {
  return typeof value === "string" && (choices as readonly string[]).includes(value) ? (value as T) : null;
}
function optionalInt(value: unknown, min = 0, max = 100000): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;
}
/** 응답의 종목 필드(선택). 형식이 틀리면 응답 전체가 잘못된 것으로 본다(다른 종목 결과가 섞이지 않게). */
function optionalTicker(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const s = string(value);
  if (!TICKER_PATTERN.test(s)) throw invalid();
  return s;
}
/** risk.harx_vol_index(선택, 설명용): 형식이 틀리거나 관측일이 질의일보다 늦으면 null. */
function volIndex(value: unknown, queryDate: string): VolIndex | null {
  const v = record(value);
  const key = optionalText(v?.key),
    label = optionalText(v?.label);
  if (!v || !key || !label || label.length > 16) return null;
  const obs = optionalDate(v.obs_date);
  if (obs !== null && obs > queryDate) return null;
  return { key, label, value: optionalNumber(v.value, 0), obs_date: obs };
}
function optionalTimestamp(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?$/.test(value) ? value : null;
}
function observations(value: unknown, latest?: string): InputObservation[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): InputObservation[] => {
    const o = record(item);
    const key = o && optionalText(o.key),
      status = o && optionalChoice(o.status, INPUT_STATUSES);
    if (!o || !key || !status) return [];
    const obs = optionalDate(o.obs_date);
    return [
      {
        key,
        label: optionalText(o.label) ?? key,
        // 기준일보다 늦은 관측일은 형식 오류로 보고 버린다(미래 값처럼 보이지 않게).
        obs_date: obs !== null && (latest === undefined || obs <= latest) ? obs : null,
        lag: optionalInt(o.lag),
        allowed: optionalInt(o.allowed),
        status,
      },
    ];
  });
}
// 관측일·데이터 신뢰성 정보는 설명용 선택 필드다: 형식이 맞지 않으면 null(빈 값)로 두고 분석 자체는 그대로 보여 준다.
function inputsAsOf(value: unknown, queryDate: string): InputsAsOf | null {
  const v = record(value);
  if (!v || optionalDate(v.date) !== queryDate) return null; // 다른 날짜의 관측일 정보는 쓰지 않는다
  const status = optionalChoice(v.status, INPUT_STATUSES);
  if (!status) return null;
  const cpi = record(v.cpi) ?? {};
  const features: Record<string, string | null> = {};
  for (const [key, val] of Object.entries(record(v.features) ?? {})) {
    const obs = optionalDate(val);
    features[key] = obs !== null && obs <= queryDate ? obs : null;
  }
  return {
    date: queryDate,
    status,
    series: observations(v.series, queryDate),
    cpi: {
      ref_month: typeof cpi.ref_month === "string" && /^\d{4}-\d{2}$/.test(cpi.ref_month) ? cpi.ref_month : null,
      release: optionalDate(cpi.release),
    },
    features,
  };
}
function dataQuality(value: unknown): DataQuality | null {
  const v = record(value);
  const status = v && optionalChoice(v.status, QUALITY_STATUSES);
  if (!v || !status) return null;
  const c = record(v.cpi),
    cpiStatus = c && optionalChoice(c.status, INPUT_STATUSES);
  return {
    status,
    active_data_date: optionalDate(v.active_data_date),
    update_result: optionalChoice(v.update_result, UPDATE_RESULTS),
    last_attempt_at: optionalTimestamp(v.last_attempt_at),
    last_success_at: optionalTimestamp(v.last_success_at),
    candidate_data_date: optionalDate(v.candidate_data_date),
    reasons: Array.isArray(v.reasons)
      ? v.reasons.flatMap((item) => {
          const r = record(item);
          const code = r && optionalText(r.code),
            message = r && optionalText(r.message);
          return code && message ? [{ code, message }] : [];
        })
      : [],
    stale_inputs: textList(v.stale_inputs),
    series: observations(v.series),
    cpi:
      c && cpiStatus
        ? {
            status: cpiStatus,
            source: optionalText(c.source),
            matches_training: typeof c.matches_training === "boolean" ? c.matches_training : null,
            latest_release: optionalDate(c.latest_release),
            used_release: optionalDate(c.used_release),
            used_ref_month: optionalDate(c.used_ref_month),
            days_since_release: optionalInt(c.days_since_release),
          }
        : null,
  };
}
function outcome(value: unknown): Outcome {
  const v = object(value);
  return {
    fwd_return_20d: nullable(v.fwd_return_20d),
    fwd_vol_20d: nullable(v.fwd_vol_20d),
    fwd_max_drawdown_20d: nullable(v.fwd_max_drawdown_20d),
    crash: v.crash === null ? null : boolean(v.crash),
  };
}
export function parseAnalysis(value: unknown): Analysis {
  const v = object(value),
    q = object(v.query),
    r = object(v.risk),
    quantiles = object(r.fwd_return_20d_quantiles);
  if (!Array.isArray(v.cases)) throw invalid();
  const queryDate = date(q.date),
    neighbors = number(r.n_neighbors);
  if (!Number.isInteger(neighbors) || neighbors < 0) throw invalid();
  const cases = v.cases.map((item) => {
    const c = object(item),
      explanation = c.explain == null ? null : object(c.explain);
    const caseDate = date(c.date);
    if (caseDate >= queryDate) throw invalid();
    return {
      ...outcome(c),
      date: caseDate,
      similarity: number(c.similarity),
      path: path(explanation?.path),
      after: afterPath(explanation?.path_after, caseDate, queryDate),
      summary:
        explanation?.summary == null ? null : string(explanation.summary),
      vix: optionalNumber(c.vix, 0),
      realized_vol_20d: optionalNumber(c.realized_vol_20d, 0),
      similarity_stats: optionalNumber(
        explanation?.similarity_stats,
        COSINE_MIN,
        COSINE_MAX,
      ),
      similarity_pattern: optionalNumber(
        explanation?.similarity_pattern,
        COSINE_MIN,
        COSINE_MAX,
      ),
      features: features(explanation?.features),
      similar: textList(explanation?.similar),
      different: textList(explanation?.different),
    };
  });
  if (new Set(cases.map((c) => c.date)).size !== cases.length) throw invalid();
  const p10 = nullable(quantiles.p10),
    p50 = nullable(quantiles.p50),
    p90 = nullable(quantiles.p90);
  if (p10 !== null && p50 !== null && p90 !== null && (p10 > p50 || p50 > p90))
    throw invalid();
  return {
    ticker: optionalTicker(v.ticker),
    query: {
      date: queryDate,
      requested: date(q.requested),
      path: path(q.path),
      after: afterPath(q.path_after, queryDate),
      vix: optionalNumber(q.vix, 0),
      realized_vol_20d: optionalNumber(q.realized_vol_20d, 0),
      inputs_asof: inputsAsOf(q.inputs_asof, queryDate),
    },
    method: string(v.method),
    method_desc: string(v.method_desc),
    cases,
    risk: {
      n_neighbors: neighbors,
      fwd_vol_20d: nullable(r.fwd_vol_20d),
      fwd_vol_model:
        typeof r.fwd_vol_model === "string" ? r.fwd_vol_model : "모델",
      fwd_vol_20d_cases: nullable(r.fwd_vol_20d_cases),
      crash_prob: probability(r.crash_prob),
      crash_prob_base_rate: probability(r.crash_prob_base_rate),
      crash_prob_harx: optionalNumber(r.crash_prob_harx, 0, 1),
      crash_prob_cases: optionalNumber(r.crash_prob_cases, 0, 1),
      crash_prob_model: optionalText(r.crash_prob_model),
      fwd_return_20d_quantiles: { p10, p50, p90 },
      fwd_max_drawdown_20d_median: nullable(r.fwd_max_drawdown_20d_median),
      harx_vol_index: volIndex(r.harx_vol_index, queryDate),
    },
    actual: v.actual === null ? null : outcome(v.actual),
    disclaimer: string(v.disclaimer),
  };
}
export function parseHealth(value: unknown): Health {
  const v = object(value);
  const result = {
    ticker: optionalTicker(v.ticker),
    status: string(v.status),
    date_start: date(v.date_start),
    date_end: date(v.date_end),
    data_date: date(v.data_date),
    stale: boolean(v.stale),
    business_days_behind: number(v.business_days_behind),
    data_quality: dataQuality(v.data_quality),
  };
  if (result.date_start > result.date_end) throw invalid();
  return result;
}
export function parseMethods(value: unknown): Methods {
  const v = object(value),
    methods = Object.fromEntries(
      Object.entries(object(v.methods)).map(([k, val]) => [k, string(val)]),
    );
  const defaultMethod = string(v.default);
  if (!Object.hasOwn(methods, defaultMethod)) throw invalid();
  return { default: defaultMethod, methods };
}
/** 수정주가 곱셈에서 생기는 반올림 오차 허용 폭(상대값). 백엔드 검증과 같은 기준이다. */
export const OHLC_TOLERANCE = 1e-6;
/**
 * 일봉 배열 검증: 날짜 형식·오름차순·중복 없음, 가격은 0보다 큰 유한수, 거래량은 0 이상 유한수,
 * 고가 ≥ max(시가, 종가, 저가)·저가 ≤ min(시가, 종가). 상대 1e-6 이내의 반올림 오차는 거부하지 않고
 * 고가·저가를 경계값으로 맞춘다. 그보다 큰 위반은 형식 오류로 거부한다.
 */
export function parseCandles(value: unknown): Candle[] {
  if (!Array.isArray(value)) throw invalid();
  const candles = value.map((item) => {
    const c = object(item);
    const result = {
      date: date(c.date),
      open: number(c.open),
      high: number(c.high),
      low: number(c.low),
      close: number(c.close),
      volume: number(c.volume),
    };
    const top = Math.max(result.open, result.close);
    const bottom = Math.min(result.open, result.close);
    if (
      result.open <= 0 ||
      result.close <= 0 ||
      result.low <= 0 ||
      result.volume < 0 ||
      result.high < Math.max(top, result.low) * (1 - OHLC_TOLERANCE) ||
      result.low > bottom * (1 + OHLC_TOLERANCE)
    )
      throw invalid();
    result.high = Math.max(result.high, top);
    result.low = Math.min(result.low, bottom);
    return result;
  });
  if (candles.some((p, i) => i > 0 && p.date <= candles[i - 1].date))
    throw invalid();
  return candles;
}
export function parsePriceSeries(value: unknown): PriceSeries {
  const v = object(value);
  const text = (field: unknown) => {
    const s = string(field).trim();
    if (!s) throw invalid();
    return s;
  };
  const lookback = number(v.lookback);
  const fetchedAt = string(v.fetchedAt);
  const result: PriceSeries = {
    symbol: text(v.symbol),
    currency: text(v.currency),
    interval: text(v.interval),
    source: text(v.source),
    sourceName: text(v.sourceName),
    adjustment: text(v.adjustment),
    adjustmentNote: string(v.adjustmentNote),
    dataDate: date(v.dataDate),
    start: date(v.start),
    end: date(v.end),
    lookback,
    fetchedAt,
    // 이전 버전 백엔드는 stale을 보내지 않는다.
    stale: v.stale === undefined ? false : boolean(v.stale),
    licenseScope: v.licenseScope === undefined || v.licenseScope === null ? null : string(v.licenseScope),
    candles: parseCandles(v.candles),
  };
  const { candles } = result;
  if (
    result.interval !== "1day" ||
    !Number.isInteger(lookback) ||
    lookback < 0 ||
    !Number.isFinite(Date.parse(fetchedAt)) ||
    result.start > result.end ||
    candles.length === 0 ||
    candles.at(-1)!.date > result.end ||
    candles.at(-1)!.date > result.dataDate ||
    candles.filter((c) => c.date < result.start).length !== lookback ||
    candles.at(-1)!.date < result.start
  )
    throw invalid();
  return result;
}
export function parseSnapshot(value: unknown): Snapshot {
  const v = object(value);
  const prices = parseCandles(v.prices);
  const analysis = parseAnalysis(v.analysis),
    dataDate = date(v.dataDate);
  if (prices.at(-1)?.date !== dataDate || analysis.query.date !== dataDate)
    throw invalid();
  return { analysis, prices, source: string(v.source), dataDate };
}
export async function request<T>(
  url: string,
  parse: (value: unknown) => T,
  signal?: AbortSignal,
  timeoutMs = 70000,
): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw timeout.aborted
      ? new ApiError("응답 시간이 초과되었습니다. 다시 시도해 주세요.", null, "CLIENT_TIMEOUT")
      : new ApiError("서버에 연결할 수 없습니다. 연결 상태를 확인하고 다시 시도해 주세요.", null, "NETWORK_ERROR");
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      "서버 응답을 읽을 수 없습니다. 서버 실행 상태를 확인해 주세요.",
      response.status,
    );
  }
  if (!response.ok) {
    const v = object(body);
    throw new ApiError(
      typeof v.message === "string" && v.message.trim()
        ? v.message
        : `요청에 실패했습니다 (${response.status}). 다시 시도해 주세요.`,
      response.status,
      typeof v.code === "string" && v.code.trim() ? v.code : null,
      retryAfterSeconds(response.headers.get("Retry-After")),
    );
  }
  return parse(body);
}
/**
 * 분석 검색. ticker가 기본 종목(SPY)이면 이전과 같은 주소로 보낸다(백엔드 기본값 = SPY).
 * 응답의 종목이 요청과 다르면 받지 않는다(다른 종목 결과를 화면에 섞지 않음).
 */
export async function search(
  dateValue: string,
  method: string,
  signal?: AbortSignal,
  ticker: string = DEFAULT_TICKER,
): Promise<Analysis> {
  const params = new URLSearchParams({
    date: date(dateValue),
    method,
    cases: "5",
    explain: "true",
  });
  if (ticker !== DEFAULT_TICKER) params.set("ticker", ticker);
  const result = await request(`/api/v1/analysis/search?${params}`, parseAnalysis, signal);
  if ((result.ticker ?? DEFAULT_TICKER) !== ticker) throw invalid();
  return result;
}
/** 종목별 AI 상태 주소(기본 종목은 이전과 같은 주소). */
export function healthUrl(ticker: string = DEFAULT_TICKER): string {
  return ticker === DEFAULT_TICKER
    ? "/api/v1/analysis/health"
    : `/api/v1/analysis/health?${new URLSearchParams({ ticker })}`;
}
/** 종목 상태 응답이 요청한 종목의 것인지 확인한다(이전 백엔드는 ticker를 보내지 않음 = SPY). */
export function parseHealthFor(ticker: string): (value: unknown) => Health {
  return (value) => {
    const health = parseHealth(value);
    if ((health.ticker ?? DEFAULT_TICKER) !== ticker) throw invalid();
    return health;
  };
}
const TICKER_STATUSES = ["ready", "loading", "unavailable"] as const;
function volRef(value: unknown): VolIndexRef | null {
  const v = record(value);
  const key = optionalText(v?.key),
    label = optionalText(v?.label);
  return key && label && label.length <= 16 ? { key, label } : null;
}
/**
 * 지원 종목 목록(/api/v1/analysis/tickers). 형식이 틀린 줄은 버리고(지원한다고 보여 주지 않음), 기본 종목이 목록에 없으면 응답 전체를 거절한다.
 * 상태를 모르는 줄은 unavailable로 본다(분석 가능한 것처럼 보이지 않게).
 */
export function parseTickers(value: unknown): TickerList {
  const v = object(value);
  const defaultTicker = string(v.default);
  if (!Array.isArray(v.tickers)) throw invalid();
  const seen = new Set<string>();
  const tickers = v.tickers.flatMap((item): TickerInfo[] => {
    const t = record(item);
    const symbol = typeof t?.ticker === "string" && TICKER_PATTERN.test(t.ticker) ? t.ticker : null;
    const name = optionalText(t?.name);
    if (!t || !symbol || !name || seen.has(symbol)) return [];
    seen.add(symbol);
    const start = optionalDate(t.date_start),
      end = optionalDate(t.date_end);
    const range = start && end && start <= end;
    return [
      {
        ticker: symbol,
        name,
        name_ko: optionalText(t.name_ko),
        exchange: optionalText(t.exchange),
        currency: optionalText(t.currency),
        aliases: textList(t.aliases).filter((a) => a.trim() && a.length <= 40).slice(0, 20),
        cnn_vol_index: volRef(t.cnn_vol_index),
        harx_vol_index: volRef(t.harx_vol_index),
        status: optionalChoice(t.status, TICKER_STATUSES) ?? "unavailable",
        date_start: range ? start : null,
        date_end: range ? end : null,
        data_quality: optionalText(t.data_quality),
        methods: textList(t.methods),
        default_method: optionalText(t.default_method),
      },
    ];
  });
  if (!seen.has(defaultTicker)) throw invalid();
  return { default: defaultTicker, tickers };
}
/** 시세 요청은 분석보다 짧게 기다린다(백엔드의 제공자 읽기 제한 20초 + 여유). */
export const PRICE_TIMEOUT_MS = 30000;
/**
 * endDate로 끝나는 일봉을 lookback개의 선행 거래일과 함께 조회한다(start=end=endDate).
 * 거래일 수로 요청하므로 달력 날짜 계산(주말·휴장일)에 의존하지 않고, endDate 이후 데이터는 받지 않는다.
 */
export async function fetchPrices(
  params: { symbol: string; endDate: string; lookback: number },
  signal?: AbortSignal,
): Promise<PriceSeries> {
  const query = new URLSearchParams({
    symbol: params.symbol,
    start: date(params.endDate),
    end: params.endDate,
    lookback: String(params.lookback),
  });
  const series = await request(`/api/v1/prices?${query}`, parsePriceSeries, signal, PRICE_TIMEOUT_MS);
  // 요청과 다른 종목·구간의 응답은 차트에 섞지 않는다.
  if (
    series.symbol !== params.symbol ||
    series.start !== params.endDate ||
    series.end !== params.endDate ||
    series.lookback > params.lookback
  )
    throw invalid();
  return series;
}
