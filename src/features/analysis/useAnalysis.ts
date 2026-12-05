import { useEffect, useRef, useState } from "react";
import { ApiError, parseSnapshot, request } from "../../lib/api";
import type { Analysis, Health, Methods, Snapshot } from "../../lib/api";
import { abortable } from "../../lib/cachedRequest";
import type { Indicator } from "./indicators";
import { dataVersion, healthCache, methodsCache, searchCache } from "./serverInfo";

export { HEALTH_TTL_MS } from "./serverInfo";

export type AnalysisRequest = { date: string; method: string };
export type AnalysisStatus = "idle" | "loading" | "success" | "error";

/**
 * 분석 화면(/service)은 라우팅으로 나갔다 들어오면 다시 마운트된다. 단일 화면이던 때처럼 페이지를 연 동안에는
 * 마지막으로 성공한 분석을 유지해, 돌아왔을 때 같은 결과를 보여 주고 search를 다시 보내지 않는다(health·methods는 serverInfo 캐시).
 * 진행 중이거나 실패한 상태는 보관하지 않는다(다시 들어오면 새로 요청). 새로고침하면 모두 처음부터 받는다.
 */
type AnalysisSession = {
  health: Health;
  methods: Methods;
  result: Analysis;
  date: string;
  method: string;
  source: "live" | "snapshot";
  requested: AnalysisRequest | null;
  lastSuccessDate: string | null;
  enabled: Indicator[];
};
let lastSession: AnalysisSession | null = null;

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
 * initial: 홈의 '상세 분석 열기'가 넘긴 날짜·방식. 화면에 들어올 때 한 번만 쓴다.
 *
 * 상태 구분
 * - date/method: 입력란 값(사용자가 고른 값)
 * - requested: 마지막으로 보낸 분석 요청
 * - result: 현재 요청의 성공 결과(진행 중·실패면 null)
 * - lastSuccessDate: 마지막으로 성공한 분석 기준일(차트가 실패·진행 중에 유지하는 날짜)
 */
export function useAnalysis(initial: AnalysisRequest | null = null) {
  // 마운트할 때 한 번만 읽는다. 이후 상태는 이 화면이 관리한다.
  const [restored] = useState(() => lastSession);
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
  const [lastSuccessDate, setLastSuccessDate] = useState<string | null>(restored?.lastSuccessDate ?? null);
  /** 서버가 Retry-After로 알려 준 재시도 가능 시각(밀리초). 그 전까지 재시도·분석 버튼을 막는다(자동 재시도 없음). */
  const [retryUntil, setRetryUntil] = useState<number | null>(null);
  const [enabled, setEnabled] = useState<Indicator[]>(
    restored?.enabled ?? ["volatility", "crash", "returns"],
  );
  const activeRequest = useRef<{ controller: AbortController; key: string } | null>(null);
  /** 직전 요청이 실패했으면 다음 요청(재시도 포함)은 AI 상태를 새로 받는다. */
  const refreshHealth = useRef(false);

  async function load(dateValue?: string, methodValue?: string, force = false) {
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
    if (dateValue) setRequested({ date: dateValue, method: methodValue ?? method });
    const refresh = refreshHealth.current;
    try {
      const [h, m] = await abortable(Promise.all([healthCache.get(refresh), methodsCache.get()]), controller.signal);
      setHealth(h);
      setMethods(m);
      if (h.status !== "ok") {
        healthCache.invalidate();
        throw new Error("AI 분석 서버가 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.");
      }
      const d = dateValue ?? h.date_end,
        chosen = methodValue ?? m.default;
      setDate(d);
      setMethod(chosen);
      setRequested({ date: d, method: chosen });
      const next = await abortable(searchCache.get({ date: d, method: chosen, version: dataVersion(h) }, force), controller.signal);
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
    if (!snapshot) return;
    activeRequest.current?.controller.abort();
    activeRequest.current = null;
    setBusy(false);
    setError("");
    setSource("snapshot");
    setResult(snapshot.analysis);
    setDate(snapshot.analysis.query.date);
    setMethod(snapshot.analysis.method);
    setRequested({ date: snapshot.analysis.query.date, method: snapshot.analysis.method });
    setLastSuccessDate(snapshot.analysis.query.date);
  }

  const status: AnalysisStatus = busy ? "loading" : error ? "error" : result ? "success" : "idle";
  // 화면을 떠날 때 보관할 상태: 성공한 결과를 보고 있을 때만(진행 중·실패면 다음 진입에서 새로 요청).
  const session = useRef<AnalysisSession | null>(null);
  useEffect(() => {
    session.current =
      status === "success" && health && methods && result
        ? { health, methods, result, date, method, source, requested, lastSuccessDate, enabled }
        : null;
  });

  useEffect(() => {
    let active = true;
    if (import.meta.env.DEV)
      loadSnapshot()
        .then((value) => {
          if (active) setSnapshot(value);
        })
        // 저장본은 선택 사항이다. 없으면 '저장된 예시 보기'와 개발용 시세 대안만 사라진다.
        .catch(() => undefined);
    // 홈에서 넘어온 조건이 지금 보고 있던 분석과 같으면 그대로 둔다(같은 조건 캐시가 있으면 요청도 없다).
    const same = restored && initial && restored.requested?.date === initial.date && restored.requested?.method === initial.method;
    if (initial && !same) void load(initial.date, initial.method);
    else if (!restored) void load();
    return () => {
      active = false;
      activeRequest.current?.controller.abort();
      lastSession = session.current;
    };
  }, []);

  return {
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
