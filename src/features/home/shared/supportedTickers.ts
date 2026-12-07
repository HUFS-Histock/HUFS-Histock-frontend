import { DEFAULT_TICKER, instrument } from "../../../lib/tickers.ts";
import type { TickerInfo, TickerList } from "../../../lib/tickers.ts";

/**
 * 홈·이용 가이드·분석 방법·종목 정보 탭의 지원 종목. 서버 종목 목록(/api/v1/analysis/tickers)에 있는 종목만 쓴다.
 * 활성 종목을 줄인 구성(HISTOCK_TICKERS=SPY 또는 SPY,QQQ)도 그대로 따라가고, 분석 화면의 검색창과 같은 목록이다.
 * 목록을 받기 전이나 받지 못했을 때는 언제나 지원되는 기본 종목(SPY)만 보여 주고 다른 종목을 짐작해 넣지 않는다.
 * 이름·거래소·기초지수·HAR-X 변동성지수는 분석 화면과 같은 instrument()에서 가져온다(화면끼리 문구가 어긋나지 않게).
 */

/** 분석 화면 주소: 기본 종목 SPY는 /service, 그 밖은 ?ticker=. (분석 화면의 표준 주소 규칙과 같다) */
export function tickerHref(ticker: string): string {
  return ticker === DEFAULT_TICKER ? "/service" : `/service?${new URLSearchParams({ ticker })}`;
}

export type TickerRow = {
  ticker: string;
  fullName: string;
  underlying: string;
  exchange: string;
  /** HAR-X 위험 추정 변동성지수(서버 값: SPY = VIX, QQQ·NVDA = VXN). */
  harx: string;
  /** CNN 입력 공포지수(모든 종목 공통 미국 VIX). */
  cnn: string;
  href: string;
  /** 서버 목록의 줄(못 받았으면 null). */
  info: TickerInfo | null;
};

/** 지원 종목 줄. 서버 목록이 있으면 그 종목·순서·값, 없으면 기본 종목 한 줄. */
export function tickerRows(list: TickerList | null): TickerRow[] {
  const symbols = list && list.tickers.length > 0 ? list.tickers.map((t) => t.ticker) : [DEFAULT_TICKER];
  return symbols.map((ticker) => {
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

/** 지원 종목 이름 나열(설명 문구용). 예: "SPY · QQQ · NVDA". */
export function tickerNames(list: TickerList | null, sep = " · "): string {
  return tickerRows(list)
    .map((t) => t.ticker)
    .join(sep);
}

/** HAR-X 입력 지수별로 묶은 종목. 예: "SPY VIX, QQQ·NVDA VXN" (SPY만이면 "SPY VIX"). */
export function harxGroups(rows: TickerRow[]): string {
  const groups = new Map<string, string[]>();
  for (const t of rows) groups.set(t.harx, [...(groups.get(t.harx) ?? []), t.ticker]);
  return [...groups].map(([index, tickers]) => `${tickers.join("·")} ${index}`).join(", ");
}

/** 목록을 아직 못 받았거나 받지 못했을 때의 안내(받았으면 null). */
export function listNote(status: "loading" | "ok" | "error", list: TickerList | null): string | null {
  if (list) return null;
  return status === "error" ? "지원 종목 목록을 불러오지 못해 기본 종목만 표시합니다." : "지원 종목을 확인하는 중입니다.";
}

/** 분석 가능 기간 문구: 서버 값이 있으면 "시작 ~ 최신", 없으면 상태 안내. */
export function rangeText(info: TickerInfo | null, status: "loading" | "ok" | "error"): string {
  if (info?.date_start && info.date_end) return `${info.date_start} ~ ${info.date_end}`;
  if (status === "loading") return "서버 확인 중";
  return "분석 화면에서 확인";
}
