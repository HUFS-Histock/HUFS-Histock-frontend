import { useEffect, useState } from "react";
import type { TickerList } from "../../lib/tickers";
import { hasLoadingTicker } from "../../lib/tickers";
import { tickersCache } from "../analysis/serverInfo";

/** 읽는 중인 종목이 있으면 이 간격으로 목록을 다시 받는다(서버 시작 직후 받은 '데이터 준비 중'이 캐시 시간 내내 남지 않게). */
export const TICKERS_SETTLE_MS = 3000;
/** 다시 받는 횟수 상한(약 1분). 그 뒤에도 읽는 중이면 다음 화면 진입·재시도 때 다시 받는다. */
const SETTLE_TRIES = 20;

export type TickersState = {
  status: "loading" | "ok" | "error";
  list: TickerList | null;
};

/**
 * 지원 종목 목록(머리글 검색창·분석 화면이 함께 쓰는 캐시). 실패하면 목록 없이 error이고, retry로 다시 받는다.
 * 목록을 못 받아도 기본 종목(SPY) 분석은 계속된다. 다른 종목은 백엔드가 지원 여부를 다시 검증한다.
 */
export function useTickers() {
  const [state, setState] = useState<TickersState>(() => {
    const cached = tickersCache.peek();
    return cached ? { status: "ok", list: cached } : { status: "loading", list: null };
  });
  const [token, setToken] = useState(0);
  const [tries, setTries] = useState(0);
  const settling = state.status === "ok" && hasLoadingTicker(state.list);
  useEffect(() => {
    if (!settling || tries >= SETTLE_TRIES) return;
    const id = setTimeout(() => {
      setTries((n) => n + 1);
      setToken((n) => n + 1); // token > 0 → 저장값을 무시하고 새로 받는다(진행 중인 같은 요청은 공유)
    }, TICKERS_SETTLE_MS);
    return () => clearTimeout(id);
  }, [settling, tries, state.list]);
  useEffect(() => {
    let active = true;
    tickersCache.get(token > 0).then(
      (list) => {
        if (active) setState({ status: "ok", list });
      },
      () => {
        if (active) setState((s) => ({ status: s.list ? "ok" : "error", list: s.list }));
      },
    );
    return () => {
      active = false;
    };
  }, [token]);
  return {
    ...state,
    retry() {
      setState((s) => (s.list ? s : { status: "loading", list: null }));
      setToken((n) => n + 1);
    },
  };
}
