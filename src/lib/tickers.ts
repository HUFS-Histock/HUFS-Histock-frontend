/**
 * 분석 종목(공통 CNN 기반 다중 종목: SPY·QQQ·NVDA).
 *
 * - 지원 여부·분석 가능 기간·상태는 서버의 종목 목록(/api/v1/analysis/tickers)이 정한다. 프론트는 목록 밖 종목을 분석 가능한 것처럼 보여 주지 않는다.
 * - 여기의 INSTRUMENTS는 화면 설명 문구(짧은 이름·기초지수·소개)만 담는다. 지원 목록이 아니다.
 * - 기본 종목은 SPY다(홈의 최신 분석, ticker 없는 주소·이전 링크).
 */

export const DEFAULT_TICKER = "SPY";
/** 서버(FastAPI·Spring Boot)와 같은 형식 규칙: 영문 대문자 1~5자, 선택적으로 '-' + 대문자 1자(예: BRK-B). */
export const TICKER_PATTERN = /^[A-Z]{1,5}(-[A-Z])?$/;

/** 형식만 정규화한다(공백 제거·대문자). 빈 값은 기본 종목, 형식이 틀리면 null. 지원 여부는 서버 목록으로 따로 본다. */
export function normalizeTicker(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim().toUpperCase();
  if (!value) return DEFAULT_TICKER;
  return value.length <= 8 && TICKER_PATTERN.test(value) ? value : null;
}

/** 화면에 다시 보여 줄 때 쓰는 입력값(길이 제한, 제어 문자 제거). React가 텍스트로 출력하므로 HTML로 해석되지 않는다. */
export function displayInput(raw: string): string {
  const text = [...raw].filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127).join("").trim();
  return text.length > 12 ? `${text.slice(0, 12)}…` : text;
}

export type VolIndexRef = { key: string; label: string };
export type TickerStatus = "ready" | "loading" | "unavailable";

/** 서버 종목 목록의 한 줄(공개 필드만). */
export type TickerInfo = {
  ticker: string;
  name: string;
  name_ko: string | null;
  exchange: string | null;
  currency: string | null;
  aliases: string[];
  /** CNN 입력 공포지수(모든 종목 미국 VIX). */
  cnn_vol_index: VolIndexRef | null;
  /** HAR-X 위험 추정의 변동성지수 입력(SPY = VIX, QQQ·NVDA = VXN). */
  harx_vol_index: VolIndexRef | null;
  status: TickerStatus;
  date_start: string | null;
  date_end: string | null;
  data_quality: string | null;
  methods: string[];
  default_method: string | null;
};
export type TickerList = { default: string; tickers: TickerInfo[] };

/** 화면 설명 문구. 서버 목록에 있는 종목만 쓰이며, 없는 종목은 서버 이름으로 대신한다. */
type InstrumentCopy = {
  /** 머리글·사이드바의 짧은 이름. */
  shortName: string;
  /** 사이드바 분류. */
  kind: string;
  /** 기초지수. */
  underlying: string;
  /** 종목 정보 탭의 정식 이름과 소개. */
  fullName: string;
  description: string;
};
const INSTRUMENTS: Record<string, InstrumentCopy> = {
  SPY: {
    shortName: "SPDR S&P 500",
    kind: "미국 ETF",
    underlying: "S&P 500",
    fullName: "SPDR S&P 500 ETF Trust",
    description: "SPY는 S&P 500 지수의 흐름을 추종하는 미국 상장 ETF입니다.",
  },
  QQQ: {
    shortName: "Invesco QQQ",
    kind: "미국 ETF",
    underlying: "나스닥 100",
    fullName: "Invesco QQQ Trust, Series 1",
    description: "QQQ는 나스닥에 상장된 비금융 대형주 100개로 구성된 나스닥 100 지수를 추종하는 미국 상장 ETF입니다.",
  },
  NVDA: {
    shortName: "NVIDIA",
    kind: "미국 개별 주식",
    underlying: "해당 없음(개별 주식)",
    fullName: "NVIDIA Corporation",
    description: "NVDA는 나스닥에 상장된 반도체 기업 엔비디아의 보통주입니다.",
  },
};

export type Instrument = InstrumentCopy & {
  ticker: string;
  exchange: string;
  currency: string;
  /** HAR-X 위험 추정에 쓰는 변동성지수 이름(서버 값, 모르면 null). */
  harxVol: string | null;
};

/** 종목 표시 정보: 설명 문구 + 서버 목록의 거래소·통화·HAR-X 지수. 목록을 아직 못 받았으면 알려진 기본값을 쓴다. */
export function instrument(ticker: string, info?: TickerInfo | null): Instrument {
  const copy = INSTRUMENTS[ticker];
  const known: Record<string, { exchange: string; harxVol: string }> = {
    SPY: { exchange: "NYSE Arca", harxVol: "VIX" },
    QQQ: { exchange: "NASDAQ", harxVol: "VXN" },
    NVDA: { exchange: "NASDAQ", harxVol: "VXN" },
  };
  return {
    shortName: copy?.shortName ?? info?.name ?? ticker,
    kind: copy?.kind ?? "미국 상장 종목",
    underlying: copy?.underlying ?? "—",
    fullName: copy?.fullName ?? info?.name ?? ticker,
    description: copy?.description ?? `${ticker}의 과거 시장 국면을 분석합니다.`,
    ticker,
    exchange: info?.exchange ?? known[ticker]?.exchange ?? "—",
    currency: info?.currency ?? "USD",
    harxVol: info?.harx_vol_index?.label ?? known[ticker]?.harxVol ?? null,
  };
}

/**
 * 검색 예시 문구(예: "QQQ, 나스닥 100"): 서버 목록에서 기본 종목이 아닌 첫 종목(없으면 기본 종목)의 티커와 한글 별칭.
 * 활성 종목이 줄어든 구성(HISTOCK_TICKERS)에서도 목록에 없는 종목을 예로 들지 않는다.
 */
export function searchExample(list: TickerList | null): string {
  const tickers = list?.tickers ?? [];
  const pick = tickers.find((t) => t.ticker !== (list?.default ?? DEFAULT_TICKER)) ?? tickers[0];
  if (!pick) return DEFAULT_TICKER;
  const ko = pick.aliases.find((a) => /[가-힣]/.test(a)) ?? pick.name_ko;
  return ko ? `${pick.ticker}, ${ko}` : pick.ticker;
}

/** 검색어 비교용: 소문자, 공백·하이픈·마침표·앰퍼샌드 제거("S&P 500" = "sp500", "나스닥 100" = "나스닥100"). */
function fold(text: string): string {
  return text.toLowerCase().replace(/[\s\-.&·_]/g, "");
}

export type TickerMatch = { info: TickerInfo; rank: number };
/**
 * 검색어와 맞는 지원 종목. 빈 검색어는 전체 목록(서버 순서).
 * 순위: 티커 일치(0) → 티커 앞부분(1) → 이름·별칭 앞부분(2) → 이름·별칭 포함(3). 같은 순위는 서버 순서.
 */
export function matchTickers(list: TickerInfo[], query: string): TickerMatch[] {
  const q = fold(query);
  if (!q) return list.map((info) => ({ info, rank: 0 }));
  const out: TickerMatch[] = [];
  list.forEach((info) => {
    const symbol = fold(info.ticker);
    const names = [info.name, info.name_ko ?? "", ...info.aliases, INSTRUMENTS[info.ticker]?.shortName ?? ""].map(fold).filter(Boolean);
    const rank =
      symbol === q ? 0 : symbol.startsWith(q) ? 1 : names.some((n) => n.startsWith(q)) ? 2 : names.some((n) => n.includes(q)) ? 3 : -1;
    if (rank >= 0) out.push({ info, rank });
  });
  return out.sort((a, b) => a.rank - b.rank);
}

/** 아직 데이터를 읽는 중(loading)인 종목이 있는가(서버 시작 직후). */
export function hasLoadingTicker(list: TickerList | null | undefined): boolean {
  return !!list && list.tickers.some((t) => t.status === "loading");
}

export const STATUS_TEXT: Record<TickerStatus, string> = {
  ready: "분석 가능",
  loading: "데이터 준비 중",
  unavailable: "일시적으로 분석 불가",
};
