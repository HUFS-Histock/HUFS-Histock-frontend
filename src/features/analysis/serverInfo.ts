import { healthUrl, parseHealthFor, parseMethods, parseTickers, request, search } from "../../lib/api";
import type { Health } from "../../lib/api";
import { cachedRequest, keyedRequest } from "../../lib/cachedRequest";
import { DEFAULT_TICKER } from "../../lib/tickers";

/**
 * AI 상태(health) 재사용 시간. 날짜 범위·기본 날짜·데이터 신뢰성 표시용이며 AI 데이터는 하루 단위로 갱신된다.
 * 분석 요청 자체는 백엔드가 매번 자기 캐시(30초)로 범위를 검증하므로, 이 값이 조금 오래돼도 잘못된 분석이 허용되지 않는다.
 * 무효화: 분석·상태 요청 실패(다음 요청·재시도에서 새로 받음), 분석 결과 날짜가 알고 있던 최신일보다 늦을 때.
 */
export const HEALTH_TTL_MS = 5 * 60 * 1000;
/** 분석 방식 목록은 AI 서버 버전에 고정된 값이라 페이지를 연 동안 한 번만 받는다(실패하면 다음 요청에서 다시). */
const METHODS_TTL_MS = Number.POSITIVE_INFINITY;
/**
 * 분석 결과 재사용 시간. 키에 데이터 버전이 들어 있어 AI 데이터가 바뀌면(health를 새로 받은 뒤) 새로 받는다.
 * 같은 날짜로 다시 만든 데이터를 이전 AI(데이터 신뢰성 정보 없음)가 알려 주지 못하는 경우도 이 시간이 지나면 새로 받는다.
 */
export const SEARCH_TTL_MS = 10 * 60 * 1000;

/** 지원 종목 목록 재사용 시간. 종목별 상태(준비 중·일시 중단)와 분석 가능 기간을 함께 담는다. */
export const TICKERS_TTL_MS = 5 * 60 * 1000;

/**
 * 서버 정보 캐시는 페이지를 연 동안 모든 화면이 함께 쓴다(홈의 최신 분석, 분석 화면, 머리글 종목 검색).
 * 화면을 오가도 같은 캐시라 health·methods를 다시 보내지 않는다. 새로고침하면 처음부터 받는다.
 * AI 상태(health)는 종목마다 따로 둔다(분석 가능 기간·데이터 버전·데이터 신뢰성이 종목별). 분석 방식 목록은 모든 종목에 같다.
 */
const healthCaches = new Map<string, ReturnType<typeof makeHealthCache>>();
function makeHealthCache(ticker: string) {
  return cachedRequest(() => request(healthUrl(ticker), parseHealthFor(ticker)), HEALTH_TTL_MS);
}
/** 종목별 AI 상태 캐시(같은 종목이면 같은 인스턴스). */
export function healthFor(ticker: string = DEFAULT_TICKER) {
  let cache = healthCaches.get(ticker);
  if (!cache) {
    cache = makeHealthCache(ticker);
    healthCaches.set(ticker, cache);
  }
  return cache;
}
/** 기본 종목(SPY)의 AI 상태: 홈의 최신 분석·서버 정보가 쓴다. */
export const healthCache = healthFor(DEFAULT_TICKER);
export const methodsCache = cachedRequest(() => request("/api/v1/analysis/methods", parseMethods), METHODS_TTL_MS);
export const tickersCache = cachedRequest(() => request("/api/v1/analysis/tickers", parseTickers), TICKERS_TTL_MS);

/**
 * AI 데이터 버전: 분석 가능한 마지막 날짜 + 마지막 정상 갱신 시각(health.data_quality.last_success_at).
 * 새 데이터가 활성화되면 바뀌고, 갱신이 검증에 실패해 보류되면 그대로다(마지막 정상 분석을 계속 보여 줌).
 */
export function dataVersion(health: Health): string {
  return `${health.date_end}|${health.data_quality?.last_success_at ?? ""}`;
}

/** ticker를 생략하면 기본 종목(SPY). 데이터 버전은 그 종목의 health로 만든다. */
export type SearchArgs = { date: string; method: string; version: string; ticker?: string };
/** 분석 결과 캐시 키: 종목·날짜·방식·그 종목의 데이터 버전. */
export function searchKey(args: SearchArgs): string {
  return `${args.ticker ?? DEFAULT_TICKER}|${args.date}|${args.method}|${args.version}`;
}
/**
 * 분석 결과 캐시: 홈과 분석 화면이 같은 종목·날짜·방식·데이터 버전의 결과를 함께 쓴다.
 * 화면을 오가거나 홈의 '상세 분석 열기'로 들어와도 같은 조건이면 search를 다시 보내지 않는다.
 * 분석 화면의 '분석하기'(사용자가 직접 누름)는 force로 새로 받는다.
 */
export const searchCache = keyedRequest(
  (args: SearchArgs) => search(args.date, args.method, undefined, args.ticker ?? DEFAULT_TICKER),
  searchKey,
  SEARCH_TTL_MS,
);
