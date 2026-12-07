import { DEFAULT_TICKER } from "../../lib/tickers";

/**
 * 페이지를 연 동안 분석 화면에서 마지막으로 본 종목. 주 메뉴의 '시장 분석'이 그 종목 주소로 돌아가게 한다.
 * 주소 /service(ticker 없음)는 항상 기본 종목 SPY다(이전 링크와 같은 뜻). 새로고침하면 기본값으로 돌아간다.
 */
let last: string = DEFAULT_TICKER;

export function rememberTicker(ticker: string) {
  last = ticker;
}

/** 주 메뉴 '시장 분석' 주소. */
export function serviceMenuHref(): string {
  return last === DEFAULT_TICKER ? "/service" : `/service?${new URLSearchParams({ ticker: last })}`;
}
