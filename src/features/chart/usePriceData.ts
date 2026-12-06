import { useEffect, useReducer, useRef, useState } from "react";
import { ApiError, fetchPrices } from "../../lib/api";
import type { Analysis, Candle, Snapshot } from "../../lib/api";
import { windowFor } from "./chartMath";
import {
  CASE_LOOKBACK,
  MAIN_LOOKBACK,
  PRICE_SYMBOL,
  findWindow,
  priceLabels,
  priceRequest,
  priceStatus,
  snapshotMode,
} from "./priceData";
import type { PriceEntry, PriceRequest } from "./priceData";
import { checkWindows, diffText } from "./priceConsistency";

/** 받아 둔 응답 수 상한. 화면에 필요한 요청(현재 기준일·현재 Top 5)은 지우지 않는다. */
const MAX_ENTRIES = 40;

type Options = {
  displayDate: string | undefined;
  result: Analysis | null;
  snapshot: Snapshot | null;
  analysisSource: "live" | "snapshot";
};

/**
 * 시세 API 조회와 상태 관리.
 * - 현재 기준일: start=end=기준일, lookback=239(120거래일 보기 + 120일 이동평균)
 * - Top 5 과거 사례: 현재 기준일 시세를 받은 뒤 사례별 lookback=20. 이미 받은 블록에 있으면 요청하지 않는다.
 * - 같은 요청은 한 번만 보낸다(키 = 종목|기준일|lookback). 기준일·사례가 바뀌면 진행 중인 요청을 취소하고,
 *   늦게 도착한 응답은 자기 키에만 기록되므로 새 분석과 이전 시세가 섞이지 않는다.
 * - 취소는 다음 작업 단위로 미룬다: 같은 키로 곧바로 다시 필요해지면(React StrictMode의 effect 재실행 등)
 *   취소를 거두고 진행 중인 요청을 그대로 쓴다.
 * - 시세 실패는 AI 분석 상태와 분리된다. 차트는 일봉이 없으면 분석 API의 누적 수익률 흐름을 그린다.
 * - 시세 API 일봉의 20거래일 누적 수익률이 분석 응답의 path(AI 데이터)와 허용 오차보다 다르면 그 기준일의 일봉을
 *   쓰지 않는다(windowAt이 null → 차트는 분석 데이터의 누적 수익률). priceConsistency.ts 참고.
 */
export function usePriceData({ displayDate, result, snapshot, analysisSource }: Options) {
  const entries = useRef(new Map<string, PriceEntry>());
  const inflight = useRef(new Map<string, { controller: AbortController; abortTimer?: ReturnType<typeof setTimeout> }>());
  const needed = useRef(new Set<string>());
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [retryToken, setRetryToken] = useState(0);
  const dev = import.meta.env.DEV;

  const main = displayDate ? priceRequest(displayDate, MAIN_LOOKBACK) : null;
  const mainKey = main?.key ?? null;
  const explicitSnapshot = dev && !!snapshot && analysisSource === "snapshot";
  const caseDates = result?.cases.map((c) => c.date) ?? [];
  const caseKey = caseDates.join(",");
  needed.current = new Set([mainKey ?? "", ...caseDates.map((d) => priceRequest(d, CASE_LOOKBACK).key)]);

  function trim() {
    for (const [key, entry] of entries.current) {
      if (entries.current.size <= MAX_ENTRIES) break;
      if (entry.state !== "loading" && !needed.current.has(key)) entries.current.delete(key);
    }
  }

  async function load(request: PriceRequest, signal: AbortSignal) {
    try {
      const series = await fetchPrices(
        { symbol: PRICE_SYMBOL, endDate: request.endDate, lookback: request.lookback },
        signal,
      );
      if (signal.aborted) return;
      inflight.current.delete(request.key);
      entries.current.set(request.key, { state: "ok", series });
    } catch (error) {
      if (signal.aborted) return;
      inflight.current.delete(request.key);
      entries.current.set(request.key, {
        state: "error",
        status: error instanceof ApiError ? error.status : null,
        code: error instanceof ApiError ? error.code : null,
        message: error instanceof Error ? error.message : "시세를 불러오지 못했습니다.",
        retryUntil: error instanceof ApiError && error.retryAfter ? Date.now() + error.retryAfter * 1000 : null,
      });
    }
    trim();
    rerender();
  }

  /** 아직 없거나 진행 중인 요청만 다시 시작할 대상이다(완료·실패한 응답은 재사용). */
  function wanted(key: string) {
    return !entries.current.has(key) || inflight.current.has(key);
  }

  /** 요청을 시작(진행 중이면 이어받기)하고, 정리 함수(취소 예약 + 진행 중 표시 제거)를 돌려준다. */
  function begin(requests: PriceRequest[]) {
    let created = false;
    const keys = requests.map((request) => {
      const running = inflight.current.get(request.key);
      if (running) {
        clearTimeout(running.abortTimer);
        running.abortTimer = undefined;
      } else {
        const controller = new AbortController();
        inflight.current.set(request.key, { controller });
        entries.current.set(request.key, { state: "loading" });
        void load(request, controller.signal);
        created = true;
      }
      return request.key;
    });
    if (created) rerender();
    return () => {
      for (const key of keys) {
        const running = inflight.current.get(key);
        if (!running) continue;
        running.abortTimer = setTimeout(() => {
          running.controller.abort();
          inflight.current.delete(key);
          if (entries.current.get(key)?.state === "loading") entries.current.delete(key);
        }, 0);
      }
    };
  }

  // 현재 기준일 시세.
  useEffect(() => {
    if (!mainKey || explicitSnapshot || !wanted(mainKey)) return;
    const [, endDate, lookback] = mainKey.split("|");
    return begin([priceRequest(endDate, Number(lookback))]);
  }, [mainKey, explicitSnapshot, retryToken]);

  const mainEntry = mainKey ? entries.current.get(mainKey) : undefined;
  const mainOk = mainEntry?.state === "ok";

  // 현재 기준일 시세를 받은 뒤에만 사례 구간을 받는다(시세 API가 꺼졌거나 실패하면 사례 요청도 보내지 않는다).
  useEffect(() => {
    if (!mainOk || !caseKey) return;
    const blocks = okBlocks(entries.current);
    const requests = caseKey
      .split(",")
      .map((d) => priceRequest(d, CASE_LOOKBACK))
      .filter((r) => wanted(r.key) && !findWindow(blocks, r.endDate, CASE_LOOKBACK + 1));
    return begin(requests);
  }, [mainOk, caseKey, retryToken]);

  const mode = snapshotMode({ dev, hasSnapshot: !!snapshot, analysisSource, main: mainEntry });
  const status = priceStatus(mainEntry, mode, !!displayDate);
  const blocks = mode ? [] : okBlocks(entries.current, mainKey);
  // 외부 시세(API)만 대조한다. 개발용 저장본은 AI 데이터에서 만든 것이라 대조 대상이 아니다.
  const checks = mode ? [] : checkWindows(result, (d) => findWindow(blocks, d, 20));
  const mismatched = new Set(checks.filter((c) => !c.ok).map((c) => c.date));

  /** endDate로 끝나는 연속 일봉 count개. 없거나 분석 데이터와 맞지 않으면 null(차트는 상대 흐름으로 대체). */
  function windowAt(endDate: string, count = 20): Candle[] | null {
    if (mode) return snapshot ? windowFor(snapshot.prices, endDate, count) : null;
    if (mismatched.has(endDate)) return null;
    return findWindow(blocks, endDate, count);
  }

  const base = priceLabels(status);
  const worst = checks.reduce((m, c) => Math.max(m, c.maxDiff), 0);
  const mismatchNote = mismatched.size
    ? `시세 제공자 데이터의 20거래일 수익률이 분석 데이터와 달라(최대 차이 ${diffText(worst)}) ${[...mismatched].join(", ")} 구간은 가격·거래량 대신 분석 데이터의 누적 수익률로 표시해요.`
    : null;
  const labels = {
    ...base,
    notice: [base.notice, mismatchNote].filter(Boolean).join(" ") || null,
  };
  const consistency = {
    /** checked: 대조한 구간 수, mismatched: 맞지 않아 일봉을 쓰지 않는 기준일, maxDiff: 대조한 구간의 최대 차이. */
    checked: checks.length,
    mismatched: [...mismatched],
    maxDiff: checks.length ? worst : null,
    summary: checks.length
      ? (mismatched.size
        ? `분석 데이터와 20거래일 수익률 대조: ${checks.length}개 구간 중 ${mismatched.size}개 불일치(최대 차이 ${diffText(worst)})`
        : `분석 데이터와 20거래일 수익률 대조: ${checks.length}개 구간 일치(최대 차이 ${diffText(worst)})`)
      : null,
  };

  /** 기준일별 빈 차트 설명: 분석 데이터와 맞지 않아 숨긴 구간은 그 이유를 밝힌다. */
  function emptyNoteFor(endDate: string | undefined): string {
    return endDate && mismatched.has(endDate)
      ? "시세 제공자 데이터가 분석 데이터와 달라 이 구간은 가격·거래량을 표시하지 않아요. 시작값을 100으로 맞춘 분석 데이터의 누적 수익률을 표시합니다."
      : labels.emptyNote;
  }

  /** 실패한 현재·사례 요청을 지우고 다시 받는다. */
  function retry() {
    for (const key of needed.current) {
      if (entries.current.get(key)?.state === "error") entries.current.delete(key);
    }
    setRetryToken((n) => n + 1);
  }

  return { status, labels, windowAt, emptyNoteFor, consistency, retry };
}

function okBlocks(entries: Map<string, PriceEntry>, firstKey: string | null = null): Candle[][] {
  const blocks: Candle[][] = [];
  const first = firstKey ? entries.get(firstKey) : undefined;
  if (first?.state === "ok") blocks.push(first.series.candles);
  for (const [key, entry] of entries) {
    if (key !== firstKey && entry.state === "ok") blocks.push(entry.series.candles);
  }
  return blocks;
}

export type PriceData = ReturnType<typeof usePriceData>;
