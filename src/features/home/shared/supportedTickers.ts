import { instrument } from "../../../lib/tickers";
import type { TickerInfo, TickerList } from "../../../lib/tickers";

/**
 * 홈·분석 방법·이용 가이드의 설명용 지원 종목(Phase 15: 공통 CNN 기반 SPY·QQQ).
 * 실제 지원 여부·상태·분석 가능 기간은 서버 종목 목록(/api/v1/analysis/tickers)이 정한다. 여기서는 설명 순서만 정하고,
 * 이름·거래소·기초지수·HAR-X 변동성지수는 분석 화면과 같은 instrument()에서 가져온다(화면끼리 문구가 어긋나지 않게).
 */
export const SUPPORTED_TICKERS = ["SPY", "QQQ"] as const;

/**
 * QQQ 데이터 범위(Phase 15 검증, AI 데이터 기준). 최신 분석 가능일은 바뀌므로 넣지 않고 서버 값을 쓴다.
 * - raw: 원자료(yfinance 수정주가) 시작일
 * - windows: 분석 구간(16개 입력 20거래일 창) 시작일. VIX3M 제공 시작과 정규화 준비 기간 때문에 SPY와 같다
 * - firstCase: 이후 20거래일 결과가 끝난 과거 사례가 처음 하나 이상 생기는 날
 * - fullNeighbors: 위험 통계 이웃 10개를 모두 채우는 첫날
 * - harx: 결과가 확정된 날이 252거래일 쌓여 HAR-X를 계산할 수 있는 첫날
 */
export const QQQ_DATA = {
  raw: "2005-01-03",
  windows: "2008-03-28",
  firstCase: "2008-04-25",
  fullNeighbors: "2009-02-06",
  harx: "2009-04-24",
} as const;

/** 분석 화면 주소: 기본 종목 SPY는 /service, 그 밖은 ?ticker=. (분석 화면의 표준 주소 규칙과 같다) */
export function tickerHref(ticker: string): string {
  return ticker === "SPY" ? "/service" : `/service?${new URLSearchParams({ ticker })}`;
}

export type TickerRow = {
  ticker: string;
  fullName: string;
  underlying: string;
  exchange: string;
  /** HAR-X 위험 추정 변동성지수(SPY = VIX, QQQ = VXN). */
  harx: string;
  /** CNN 입력 공포지수(모든 종목 공통 미국 VIX). */
  cnn: string;
  href: string;
  /** 서버 목록의 줄(못 받았으면 null). */
  info: TickerInfo | null;
};

/** 설명 표의 줄. 서버 목록을 받았으면 그 값(이름·거래소·지수)을 우선한다. */
export function tickerRows(list: TickerList | null): TickerRow[] {
  return SUPPORTED_TICKERS.map((ticker) => {
    const info = list?.tickers.find((t) => t.ticker === ticker) ?? null;
    const meta = instrument(ticker, info);
    return {
      ticker,
      fullName: meta.fullName,
      underlying: meta.underlying,
      exchange: meta.exchange,
      harx: meta.harxVol ?? "—",
      cnn: info?.cnn_vol_index?.label ?? "VIX",
      href: tickerHref(ticker),
      info,
    };
  });
}

/** 분석 가능 기간 문구: 서버 값이 있으면 "시작 ~ 최신", 없으면 상태 안내. */
export function rangeText(info: TickerInfo | null, status: "loading" | "ok" | "error"): string {
  if (info?.date_start && info.date_end) return `${info.date_start} ~ ${info.date_end}`;
  if (status === "loading") return "서버 확인 중";
  return "분석 화면에서 확인";
}
