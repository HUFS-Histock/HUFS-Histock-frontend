import type { AfterPath, Candle, Health, PriceSeries } from "../../lib/api.ts";
import { windowFor } from "./chartMath.ts";
import { DEFAULT_TICKER } from "../../lib/tickers.ts";

/** 시세 데이터 조회 규칙과 화면 문구. React와 분리해 단위 테스트한다. */
/** 기본 시세 종목. 분석 화면은 선택한 종목(SPY·QQQ·NVDA)의 시세를 받는다(요청 키에 종목이 들어간다). */
export const PRICE_SYMBOL = DEFAULT_TICKER;
/** 개발용 로컬 저장본(public/snapshot.json)의 종목. 저장본은 기본 종목(SPY) AI 데이터로만 만든다 → 다른 종목 화면에는 쓰지 않는다. */
export const SNAPSHOT_SYMBOL = DEFAULT_TICKER;
/**
 * 현재 차트 요청의 선행 거래일 수. 120거래일 보기의 첫 캔들까지 120일 이동평균을 그리려면
 * 기준일 포함 240개 일봉(선행 239개)이 필요하다(useChartView의 history 240개와 같다).
 */
export const MAIN_LOOKBACK = 239;
/** 과거 사례 요청의 선행 거래일 수: 20거래일 입력 구간 + 첫날 등락 계산용 직전 1거래일. */
export const CASE_LOOKBACK = 20;
export const NOT_CONFIGURED = "PRICE_PROVIDER_NOT_CONFIGURED";
export const DISABLED = "PRICE_PROVIDER_DISABLED";
/** 백엔드 시세 설정(PRICE_SYMBOLS)에 없는 종목. 설정 문제라 다시 시도해도 같다 → 미제공으로 표시한다. */
export const UNSUPPORTED_SYMBOL = "UNSUPPORTED_SYMBOL";

export type PriceRequest = { key: string; endDate: string; lookback: number };
/** 요청 키 = 종목|기준일|lookback. 종목이 다르면 같은 날짜라도 다른 요청이다(종목 간 일봉이 섞이지 않음). */
export function priceRequest(endDate: string, lookback: number, symbol: string = PRICE_SYMBOL): PriceRequest {
  return { key: `${symbol}|${endDate}|${lookback}`, endDate, lookback };
}

/**
 * 과거 사례 요청. AI가 이후 흐름(path_after)을 주면 이후 구간까지 한 번에 받는다:
 * end = D+n(이후 구간 마지막 거래일), lookback = 20 + n → 입력 20거래일·첫날 등락용 직전 1거래일·D0·이후 n거래일.
 * 이후 흐름이 없으면(이전 AI) 기존처럼 end = 사례일, lookback = 20. 거래일은 AI가 준 실제 거래일을 쓴다(달력 +20일 아님).
 */
export function caseRequest(c: { date: string; after: AfterPath | null }, symbol: string = PRICE_SYMBOL): PriceRequest {
  const n = c.after?.observed ?? 0;
  return n ? priceRequest(c.after!.dates[n - 1], CASE_LOOKBACK + n, symbol) : priceRequest(c.date, CASE_LOOKBACK, symbol);
}
/** 질의일 이후 관측된 구간: D0와 이후 n거래일(lookback = n). 최신 기준일처럼 관측 전이면 요청하지 않는다(null). */
export function queryAfterRequest(after: AfterPath | null, symbol: string = PRICE_SYMBOL): PriceRequest | null {
  const n = after?.observed ?? 0;
  return n ? priceRequest(after!.dates[n - 1], n, symbol) : null;
}
/**
 * 받아 둔 블록 하나 안에서 D0 일봉과 바로 다음 n개 일봉. 블록을 합치지 않는다(블록 사이 공백을 연속으로 오인하지 않음).
 * 날짜가 AI의 거래일과 같은지는 여기서 보지 않는다 → priceConsistency.checkAfters가 대조한다.
 */
export function followingCandles(blocks: Candle[][], d0: string, n: number): { base: Candle; next: Candle[] } | null {
  for (const block of blocks) {
    const k = block.findIndex((c) => c.date === d0);
    if (k >= 0 && k + n < block.length) return { base: block[k], next: block.slice(k + 1, k + 1 + n) };
  }
  return null;
}

export type PriceEntry =
  | { state: "loading" }
  | { state: "ok"; series: PriceSeries }
  | { state: "error"; status: number | null; code: string | null; message: string; retryUntil?: number | null };

export type SnapshotMode = false | "explicit" | "not-configured";

export type PriceStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "api"; series: PriceSeries }
  | { kind: "snapshot"; reason: "explicit" | "not-configured" }
  | { kind: "unavailable"; code: string }
  | { kind: "error"; code: string | null; message: string; retryUntil: number | null };

/** 여러 번 나눠 받은 일봉 블록에서 endDate로 끝나는 연속 일봉 count개를 찾는다. 블록을 합치지 않아 블록 사이 공백을 연속으로 오인하지 않는다. */
export function findWindow(blocks: Candle[][], endDate: string, count = 20): Candle[] | null {
  for (const block of blocks) {
    const found = windowFor(block, endDate, count);
    if (found) return found;
  }
  return null;
}

/**
 * 로컬 저장본(snapshot.json)은 개발 서버에서만 대안으로 쓴다.
 * - explicit: 사용자가 '저장된 예시 보기'로 저장본 분석을 고른 경우(분석과 시세를 같은 저장본에서 보여 준다)
 * - not-configured: 시세 API가 아직 설정되지 않은 로컬 개발 환경
 * 라이선스 때문에 꺼진 경우(DISABLED), 조회 실패, 운영 빌드에서는 저장본으로 우회하지 않는다.
 */
export function snapshotMode(options: {
  dev: boolean;
  hasSnapshot: boolean;
  analysisSource: "live" | "snapshot";
  main: PriceEntry | undefined;
}): SnapshotMode {
  if (!options.dev || !options.hasSnapshot) return false;
  if (options.analysisSource === "snapshot") return "explicit";
  if (options.main?.state === "error" && options.main.code === NOT_CONFIGURED) return "not-configured";
  return false;
}

export function priceStatus(main: PriceEntry | undefined, mode: SnapshotMode, hasDate: boolean): PriceStatus {
  if (mode) return { kind: "snapshot", reason: mode };
  if (!hasDate) return { kind: "idle" };
  if (!main || main.state === "loading") return { kind: "loading" };
  if (main.state === "ok") return { kind: "api", series: main.series };
  if (main.code === NOT_CONFIGURED || main.code === DISABLED || main.code === UNSUPPORTED_SYMBOL)
    return { kind: "unavailable", code: main.code };
  return { kind: "error", code: main.code, message: main.message, retryUntil: main.retryUntil ?? null };
}

export function adjustmentLabel(adjustment: string): string {
  if (adjustment === "split_dividend") return "분할·배당 수정주가";
  if (adjustment === "split") return "분할 수정주가";
  if (adjustment === "none") return "수정 전 가격";
  return adjustment;
}

/** fetchedAt(ISO) → "2026-11-30 14:05" (보는 사람의 현지 시각). */
export function fetchedText(fetchedAt: string): string {
  const d = new Date(fetchedAt);
  if (!Number.isFinite(d.getTime())) return fetchedAt;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const RELATIVE_FLOW = "시작값을 100으로 맞춘 누적 수익률을 표시합니다.";

export type PriceLabels = {
  /** 차트 위 출처 배지. */
  badge: string;
  /** 하단 출처 줄의 가격·거래량 항목. */
  footer: string;
  /** 사이드바 기준 문구(기준일 뒤). */
  sidebar: string;
  /** 일봉이 없는 차트 자리에 보여 줄 설명. */
  emptyNote: string;
  /** 차트 아래 안내(없으면 null). */
  notice: string | null;
  /** 다시 시도 버튼 표시 여부. */
  retry: boolean;
};

export function priceLabels(status: PriceStatus): PriceLabels {
  switch (status.kind) {
    case "idle":
      return { badge: "시세 대기 중", footer: "대기 중", sidebar: "분석 기준", emptyNote: `가격·거래량을 준비하고 있어요. ${RELATIVE_FLOW}`, notice: null, retry: false };
    case "loading":
      return { badge: "시세 불러오는 중", footer: "불러오는 중", sidebar: "분석 기준", emptyNote: `가격·거래량을 불러오는 중이에요. 그동안 ${RELATIVE_FLOW}`, notice: null, retry: false };
    case "api": {
      const { series } = status;
      const adjusted = adjustmentLabel(series.adjustment);
      return {
        badge: `${series.sourceName} · ${adjusted} · 실시간 아님${series.stale ? " · 이전 수신본" : ""}${
          series.licenseScope === "internal" ? " · 내부 검증용" : ""
        }`,
        footer: `${series.sourceName}(${adjusted}, 시세 최신 ${series.dataDate}${series.stale ? ", 이전 수신본" : ""})`,
        sidebar: "외부 시세 종가 기준",
        emptyNote: `이 구간의 가격·거래량을 받지 못했어요. ${RELATIVE_FLOW}`,
        notice: series.stale
          ? `시세 제공자에서 새 데이터를 받지 못해 ${fetchedText(series.fetchedAt)}에 받은 데이터를 표시하고 있어요.`
          : null,
        retry: false,
      };
    }
    case "snapshot":
      return {
        badge: "로컬 저장본(개발용) · 실시간 아님",
        footer: "로컬 저장본(개발용)",
        sidebar: "저장된 종가 기준",
        emptyNote: `이 구간은 로컬 저장본에 없어요. ${RELATIVE_FLOW}`,
        notice: status.reason === "not-configured"
          ? "시세 API가 설정되지 않아 개발용 로컬 저장본으로 가격·거래량을 표시합니다."
          : null,
        retry: false,
      };
    case "unavailable":
      return {
        badge: "시세 데이터 미제공",
        footer: "미제공",
        sidebar: "분석 기준",
        emptyNote: status.code === DISABLED
          ? `시세 제공자의 이용 조건상 이 환경에서는 가격·거래량을 표시하지 않아요. ${RELATIVE_FLOW}`
          : status.code === UNSUPPORTED_SYMBOL
            ? `이 환경에서는 이 종목의 가격·거래량을 제공하지 않아요. ${RELATIVE_FLOW}`
            : `현재 가격·거래량 데이터를 제공하지 않아요. ${RELATIVE_FLOW}`,
        notice: null,
        retry: false,
      };
    case "error":
      return {
        badge: "시세 조회 실패",
        footer: "조회 실패",
        sidebar: "분석 기준",
        emptyNote: `가격·거래량을 불러오지 못했어요. ${RELATIVE_FLOW}`,
        notice: `시세를 불러오지 못했어요. ${status.message}`,
        retry: true,
      };
  }
}

/**
 * 최신 분석을 보고 있는데 시세 제공자에 더 늦은 거래일이 있으면 두 기준일을 구분해 알린다.
 * 차트는 분석 기준일까지만 그리므로(시세 요청 end = 분석 기준일) 시세 최신일과 다를 수 있다.
 * AI 데이터 갱신이 보류된 경우(Phase 12-B)는 그 사실도 함께 밝힌다. 과거 날짜를 분석할 때는 표시하지 않는다.
 */
export function priceDateText(prices: { status: PriceStatus }, displayDate: string | undefined, health: Health | null): string | null {
  const { status } = prices;
  if (status.kind !== "api" || !displayDate || !health || displayDate !== health.date_end) return null;
  const { dataDate } = status.series;
  if (dataDate <= displayDate) return null;
  const quality = health.data_quality;
  const held =
    quality?.status === "held"
      ? ` AI 분석 데이터는 새 데이터가 신뢰성 검증을 통과하지 못해 갱신을 보류하고 마지막 정상 데이터(${quality.active_data_date ?? health.date_end})로 분석하고 있어요.`
      : "";
  return `시세는 ${dataDate}까지 받았지만 AI 분석 데이터가 ${displayDate}까지라 차트는 분석 기준일(${displayDate})까지 표시해요.${held}`;
}
