import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../../lib/api";
import type { Analysis, Health, Methods } from "../../../lib/api";
import { abortable } from "../../../lib/cachedRequest";
import { dataVersion, healthCache, methodsCache, searchCache } from "../../analysis/serverInfo";

export type LatestAnalysis = {
  status: "loading" | "success" | "error";
  health: Health | null;
  methods: Methods | null;
  result: Analysis | null;
  error: string;
  /** Retry-After에 따른 재시도 가능 시각(밀리초). */
  retryUntil: number | null;
};

/**
 * 홈의 최신 분석: AI가 분석할 수 있는 마지막 정상 데이터 날짜(health.date_end)와 서버 기본 방식으로 분석 화면과 같은 결과를 보여 준다.
 * - health·methods·분석 결과 모두 분석 화면과 같은 캐시를 쓴다 → 같은 조건이면 화면을 오가도 요청을 다시 보내지 않는다.
 * - 데이터 버전(마지막 날짜·마지막 정상 갱신 시각)이 바뀌면 새 결과를 받는다. 갱신이 보류되면 마지막 정상 분석이 그대로다.
 * - 실패하면 오류와 다시 시도(Retry-After 동안 막음)를 보여 주고, 예시 값으로 대신하지 않는다.
 */
export function useLatestAnalysis() {
  const [state, setState] = useState<LatestAnalysis>(
    () => cachedLatest() ?? { status: "loading", health: null, methods: null, result: null, error: "", retryUntil: null },
  );
  const active = useRef<AbortController | null>(null);
  /** 직전 요청이 실패했으면 다음 요청(다시 시도)은 AI 상태를 새로 받는다. */
  const refresh = useRef(false);

  async function load() {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    // 캐시로 이미 그린 결과가 있으면 확인하는 동안 그대로 둔다(같은 조건이면 캐시에서 바로 끝난다).
    setState((s) => (s.status === "success" ? s : { ...s, status: "loading", error: "", retryUntil: null }));
    let health: Health | null = null,
      methods: Methods | null = null;
    try {
      [health, methods] = await abortable(Promise.all([healthCache.get(refresh.current), methodsCache.get()]), controller.signal);
      if (health.status !== "ok") {
        healthCache.invalidate();
        throw new Error("AI 분석 서버가 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.");
      }
      const result = await abortable(
        searchCache.get({ date: health.date_end, method: methods.default, version: dataVersion(health) }),
        controller.signal,
      );
      // AI 데이터가 갱신돼 알고 있던 최신일보다 늦은 결과가 오면 다음에 범위를 새로 받는다.
      if (result.query.date > health.date_end) healthCache.invalidate();
      refresh.current = false;
      setState({ status: "success", health, methods, result, error: "", retryUntil: null });
    } catch (e) {
      if (controller.signal.aborted) return;
      refresh.current = true;
      setState({
        status: "error",
        health,
        methods,
        result: null,
        error: e instanceof Error ? e.message : "최신 분석을 불러오지 못했습니다. 다시 시도해 주세요.",
        retryUntil: e instanceof ApiError && e.retryAfter ? Date.now() + e.retryAfter * 1000 : null,
      });
    }
  }

  useEffect(() => {
    void load();
    return () => active.current?.abort();
  }, []);

  return { ...state, retry: load };
}

/**
 * 이미 받아 둔(유효기간 안) health·methods·최신 분석이 모두 있으면 그 상태를 돌려준다. 요청은 보내지 않는다.
 * 화면 전환(View Transition) 중에는 effect가 전환이 끝난 뒤 실행되므로, 이것으로 첫 그림을 그려야 다시 들어온 홈이
 * 빈 카드로 미끄러져 들어오지 않는다. effect의 load()는 그대로 실행되어 캐시를 확인한다.
 */
function cachedLatest(): LatestAnalysis | null {
  const health = healthCache.peek();
  const methods = methodsCache.peek();
  if (!health || !methods || health.status !== "ok") return null;
  const result = searchCache.peek({ date: health.date_end, method: methods.default, version: dataVersion(health) });
  return result ? { status: "success", health, methods, result, error: "", retryUntil: null } : null;
}

/**
 * 분석 화면을 같은 날짜·방식으로 연다(결과가 있을 때만 조건을 넘긴다. 분석 화면은 한 번만 쓰고 주소에서 지운다).
 * 홈의 최신 분석은 기본 종목(SPY)이고, ticker 없는 분석 화면 주소는 SPY다.
 */
export function serviceHref(date: string | undefined, method: string | undefined): string {
  return date && method ? `/service?${new URLSearchParams({ date, method })}` : "/service";
}
