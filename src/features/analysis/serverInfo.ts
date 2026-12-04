import { parseHealth, parseMethods, request } from "../../lib/api";
import { cachedRequest } from "../../lib/cachedRequest";

/**
 * AI 상태(health) 재사용 시간. 날짜 범위·기본 날짜 표시용이며 AI 데이터는 하루 단위로 갱신된다.
 * 분석 요청 자체는 백엔드가 매번 자기 캐시(30초)로 범위를 검증하므로, 이 값이 조금 오래돼도 잘못된 분석이 허용되지 않는다.
 * 무효화: 분석·상태 요청 실패(다음 요청·재시도에서 새로 받음), 분석 결과 날짜가 알고 있던 최신일보다 늦을 때.
 */
export const HEALTH_TTL_MS = 5 * 60 * 1000;
/** 분석 방식 목록은 AI 서버 버전에 고정된 값이라 페이지를 연 동안 한 번만 받는다(실패하면 다음 요청에서 다시). */
const METHODS_TTL_MS = Number.POSITIVE_INFINITY;

/**
 * 서버 정보 캐시는 페이지를 연 동안 모든 화면이 함께 쓴다(홈의 데이터 기준일 표시, 분석 화면).
 * 화면을 오가도 같은 캐시라 health·methods를 다시 보내지 않는다. 새로고침하면 처음부터 받는다.
 */
export const healthCache = cachedRequest(() => request("/api/v1/analysis/health", parseHealth), HEALTH_TTL_MS);
export const methodsCache = cachedRequest(() => request("/api/v1/analysis/methods", parseMethods), METHODS_TTL_MS);
