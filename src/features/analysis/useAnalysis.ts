import { useEffect, useRef, useState } from "react";
import { ApiError, parseSnapshot, request } from "../../lib/api";
import type { Analysis, Health, Methods, Snapshot } from "../../lib/api";
import { abortable } from "../../lib/cachedRequest";
import type { Indicator } from "./indicators";
import { dataVersion, healthFor, methodsCache, searchCache } from "./serverInfo";
import { SNAPSHOT_SYMBOL } from "../chart/priceData";

export { HEALTH_TTL_MS } from "./serverInfo";

export type AnalysisRequest = { date: string; method: string };
/** 주소(?date=…&method=…)나 종목 전환이 넘긴 첫 요청. date가 null이면 그 종목의 최신 분석일. */
export type InitialRequest = { date: string | null; method: string | null };
export type AnalysisStatus = "idle" | "loading" | "success" | "error";

/**
 * 분석 화면(/service)은 라우팅으로 나갔다 들어오면 다시 마운트된다. 단일 화면이던 때처럼 페이지를 연 동안에는
 * 마지막으로 성공한 분석을 유지해, 돌아왔을 때 같은 결과를 보여 주고 search를 다시 보내지 않는다(health·methods는 serverInfo 캐시).
 * 진행 중이거나 실패한 상태는 보관하지 않는다(다시 들어오면 새로 요청). 새로고침하면 모두 처음부터 받는다.
 * 종목마다 따로 보관한다(QQQ로 바꿨다가 SPY로 돌아오면 SPY의 마지막 분석을 그대로 보여 준다).
 */
type AnalysisSession = {
  health: Health;
  methods: Methods;
  result: Analysis;
  date: string;
  method: string;
  source: "live" | "snapshot";
  requested: AnalysisRequest | null;
  latest: boolean;
  lastSuccessDate: string | null;
  enabled: Indicator[];
};
const lastSessions = new Map<string, AnalysisSession>();

// 개발용 저장본은 개발 서버에서만 받는다(운영 빌드에는 포함되지 않아 요청해도 404). StrictMode 재실행에도 한 번만 요청.
let snapshotRequest: Promise<Snapshot> | null = null;
function loadSnapshot(): Promise<Snapshot> {
  snapshotRequest ??= request("/snapshot.json", parseSnapshot);
  return snapshotRequest;
}

/**
 * 분석 데이터 파이프라인: 백엔드 분석 API와 (개발용) 로컬 저장본 스냅숏을 가져온다.
 * 가격·거래량은 usePriceData가 시세 API에서 받는다.
 * 분석 결과는 홈과 같은 캐시(searchCache)를 쓴다: 처음 들어올 때·홈에서 넘어올 때는 같은 조건의 결과를 재사용하고,
 * 사용자가 '분석하기'·'다시 시도'를 누르면(force) 새로 받는다.
 *
 * ticker: 분석 종목. 화면(Service)은 종목이 바뀌면 이 훅을 새로 마운트한다 → 이전 종목의 진행 중 요청은 취소되고
 *   늦게 도착한 응답은 버려진다. AI 상태(health)·분석 결과 캐시도 종목별이다.
 * initial: 홈의 '상세 분석 열기'·종목 전환이 넘긴 날짜·방식. 화면에 들어올 때 한 번만 쓴다.
 *   날짜가 그 종목의 분석 가능 기간 밖이면 가장 가까운 분석 가능일로 옮기고 이유를 dateNotice로 알린다.
 * defaults: 같은 화면에서 종목만 바꿀 때 이어받는 보조지표 선택.
 *
 * 상태 구분
 * - date/method: 입력란 값(사용자가 고른 값)
 * - requested: 마지막으로 보낸 분석 요청, latest: 그 요청이 날짜를 정하지 않은(최신 분석일) 요청인지
 * - result: 현재 요청의 성공 결과(진행 중·실패면 null)
 * - lastSuccessDate: 마지막으로 성공한 분석 기준일(차트가 실패·진행 중에 유지하는 날짜)
 */
export function useAnalysis(
  ticker: string,
  initial: InitialRequest | null = null,
  defaults: { enabled?: Indicator[] } = {},
) {
  // 마운트할 때 한 번만 읽는다. 이후 상태는 이 화면이 관리한다.
  const [restored] = useState(() => lastSessions.get(ticker) ?? null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [health, setHealth] = useState<Health | null>(restored?.health ?? null);
  const [methods, setMethods] = useState<Methods | null>(restored?.methods ?? null);
  const [result, setResult] = useState<Analysis | null>(restored?.result ?? null);
  const [date, setDate] = useState(restored?.date ?? ""),
    [method, setMethod] = useState(restored?.method ?? "hybrid");
  const [source, setSource] = useState<"live" | "snapshot">(restored?.source ?? "live");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(!restored);
  const [requested, setRequested] = useState<AnalysisRequest | null>(restored?.requested ?? null);
  const [latest, setLatest] = useState(restored?.latest ?? !initial?.date);
  /** 넘겨받은 날짜를 그 종목의 분석 가능 기간에 맞춰 옮겼을 때의 안내(다음 요청에서 지운다). */
  const [dateNotice, setDateNotice] = useState<string | null>(null);
  const [lastSuccessDate, setLastSuccessDate] = useState<string | null>(restored?.lastSuccessDate ?? null);
  /** 서버가 Retry-After로 알려 준 재시도 가능 시각(밀리초). 그 전까지 재시도·분석 버튼을 막는다(자동 재시도 없음). */
  const [retryUntil, setRetryUntil] = useState<number | null>(null);
  const [enabled, setEnabled] = useState<Indicator[]>(
    restored?.enabled ?? defaults.enabled ?? ["volatility", "crash", "returns"],
  );
  const activeRequest = useRef<{ controller: AbortController; key: string } | null>(null);
  /** 직전 요청이 실패했으면 다음 요청(재시도 포함)은 AI 상태를 새로 받는다. */
  const refreshHealth = useRef(false);

  /** adjust: 넘겨받은 날짜(주소·종목 전환)를 그 종목의 분석 가능 기간에 맞춘다. 사용자가 입력한 날짜는 서버가 검증한다. */
  async function load(dateValue?: string, methodValue?: string, force = false, adjust = false) {
    const key = `${dateValue ?? ""}|${methodValue ?? ""}`;
    // 같은 조건의 요청이 진행 중이면 새로 보내지 않는다.
    if (activeRequest.current && !activeRequest.current.controller.signal.aborted && activeRequest.current.key === key)
      return;
    activeRequest.current?.controller.abort();
    const controller = new AbortController();
    activeRequest.current = { controller, key };
    setBusy(true);
    setError("");
    setRetryUntil(null);
    setSource("live");
    setResult(null);
    setDateNotice(null);
    setLatest(!dateValue);
    if (dateValue) setRequested({ date: dateValue, method: methodValue ?? method });
    const refresh = refreshHealth.current;
    const healthCache = healthFor(ticker);
    try {
      const [h, m] = await abortable(Promise.all([healthCache.get(refresh), methodsCache.get()]), controller.signal);
      setHealth(h);
      setMethods(m);
      if (h.status !== "ok") {
        healthCache.invalidate();
        throw new Error("AI 분석 서버가 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.");
      }
      let d = dateValue ?? h.date_end;
      const chosen = methodValue ?? m.default;
      if (adjust && dateValue && (d < h.date_start || d > h.date_end)) {
        d = d < h.date_start ? h.date_start : h.date_end;
        setDateNotice(
          `선택한 날짜 ${dateValue}는 ${ticker}의 분석 가능 기간(${h.date_start} ~ ${h.date_end}) 밖이라 ` +
            `가장 가까운 분석 가능일 ${d}로 옮겨 분석했어요.`,
        );
      }
      setDate(d);
      setMethod(chosen);
      setRequested({ date: d, method: chosen });
      const next = await abortable(
        searchCache.get({ ticker, date: d, method: chosen, version: dataVersion(h) }, force),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      // AI 데이터가 갱신돼 알고 있던 최신일보다 늦은 결과가 오면 다음 요청에서 범위를 새로 받는다.
      if (next.query.date > h.date_end) healthCache.invalidate();
      refreshHealth.current = false;
      setResult(next);
      setLastSuccessDate(next.query.date);
    } catch (e) {
      if (controller.signal.aborted) return;
      refreshHealth.current = true;
      setRetryUntil(e instanceof ApiError && e.retryAfter ? Date.now() + e.retryAfter * 1000 : null);
      setError(
        e instanceof Error
          ? e.message
          : "분석 중 오류가 발생했습니다. 다시 시도해 주세요.",
      );
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
        activeRequest.current = null;
      }
    }
  }

  /** 네트워크 호출 없이 저장된 예시 분석으로 전환한다. */
  function applySnapshot() {
    if (!snapshot || ticker !== SNAPSHOT_SYMBOL) return;
    activeRequest.current?.controller.abort();
    activeRequest.current = null;
    setBusy(false);
    setError("");
    setSource("snapshot");
    setResult(snapshot.analysis);
    setDate(snapshot.analysis.query.date);
    setMethod(snapshot.analysis.method);
    setRequested({ date: snapshot.analysis.query.date, method: snapshot.analysis.method });
    setLatest(false);
    setDateNotice(null);
    setLastSuccessDate(snapshot.analysis.query.date);
  }

  const status: AnalysisStatus = busy ? "loading" : error ? "error" : result ? "success" : "idle";
  // 화면을 떠날 때 보관할 상태: 성공한 결과를 보고 있을 때만(진행 중·실패면 다음 진입에서 새로 요청).
  const session = useRef<AnalysisSession | null>(null);
  useEffect(() => {
    session.current =
      status === "success" && health && methods && result
        ? { health, methods, result, date, method, source, requested, latest, lastSuccessDate, enabled }
        : null;
  });

  useEffect(() => {
    let active = true;
    // 개발용 저장본은 SPY AI 데이터로 만든 것이라 다른 종목 화면에서는 받지 않는다.
    if (import.meta.env.DEV && ticker === SNAPSHOT_SYMBOL)
      loadSnapshot()
        .then((value) => {
          if (active) setSnapshot(value);
        })
        // 저장본은 선택 사항이다. 없으면 '저장된 예시 보기'와 개발용 시세 대안만 사라진다.
        .catch(() => undefined);
    // 넘어온 조건이 지금 보고 있던 분석과 같으면 그대로 둔다(같은 조건 캐시가 있으면 요청도 없다).
    // 방식을 정하지 않았으면 보관한 분석의 방식이면 같다고 본다. 날짜를 정하지 않았으면(최신) 보관한 분석도 최신 요청이어야 같다.
    const same =
      restored &&
      initial &&
      (initial.date ? restored.requested?.date === initial.date : restored.latest) &&
      (initial.method === null || restored.requested?.method === initial.method);
    if (initial && !same) void load(initial.date ?? undefined, initial.method ?? undefined, false, true);
    else if (!restored) void load();
    return () => {
      active = false;
      activeRequest.current?.controller.abort();
      if (session.current) lastSessions.set(ticker, session.current);
      else lastSessions.delete(ticker);
    };
  }, []);

  return {
    ticker,
    snapshot,
    health,
    methods,
    result,
    date,
    method,
    source,
    error,
    busy,
    status,
    requested,
    latest,
    dateNotice,
    lastSuccessDate,
    retryUntil,
    enabled,
    setError,
    setDate,
    setMethod,
    setEnabled,
    load,
    applySnapshot,
  };
}
