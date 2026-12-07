import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { SiteHeader } from "../header/SiteHeader";
import { InstrumentSidebar } from "../instrument/InstrumentSidebar";
import { WorkspacePanel } from "../workspace/WorkspacePanel";
import type { ViewPrefs } from "../workspace/WorkspacePanel";
import { useAnalysis } from "../analysis/useAnalysis";
import type { InitialRequest } from "../analysis/useAnalysis";
import type { Indicator } from "../analysis/indicators";
import { useChartView } from "../chart/useChartView";
import { usePriceData } from "../chart/usePriceData";
import { useTickers } from "../ticker/useTickers";
import { rememberTicker } from "../ticker/lastTicker";
import { DEFAULT_TICKER, displayInput, instrument, normalizeTicker } from "../../lib/tickers";
import type { TickerInfo, TickerList } from "../../lib/tickers";

/** 홈 '상세 분석 열기'·종목 전환이 넘긴 ?date=…&method=… 값. 형식이 틀리면 쓰지 않는다(범위·방식은 서버가 다시 검증). */
function initialRequest(date: string | null, method: string | null): InitialRequest | null {
  const d = date !== null && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    m = method !== null && /^[a-z0-9_]{1,32}$/.test(method) ? method : null;
  return d || m ? { date: d, method: m } : null;
}

/** 종목을 바꿀 때 이어받는 사용자 선택: 보던 분석의 날짜·방식(최신이면 날짜 없음), 보조지표, 화면 보기 설정. */
type Carry = { date: string | null; method: string | null; latest: boolean; enabled: Indicator[] | null; view: ViewPrefs | null };

function unsupportedText(raw: string, list: TickerList | null): string {
  const shown = displayInput(raw);
  const supported = list ? list.tickers.map((t) => t.ticker).join(", ") : DEFAULT_TICKER;
  return `${shown ? `'${shown}'은(는) ` : ""}지원하지 않는 종목이라 기본 종목 ${DEFAULT_TICKER}를 표시해요. 현재 지원 종목: ${supported}. 개별 주식은 아직 지원하지 않아요.`;
}

/**
 * 시장 분석 화면. 주소 규칙(기존 라우팅과 호환):
 * - /service?ticker=QQQ: 종목. 주소에 남아 새로고침·뒤로 가기에도 같은 종목을 연다.
 *   ticker가 없으면 기본 종목 SPY(이전 주소·홈 링크와 같은 뜻)이고, SPY는 표준 주소 /service로 둔다.
 *   주 메뉴 '시장 분석'은 마지막으로 본 종목의 주소로 간다(lastTicker.ts).
 * - &date=YYYY-MM-DD&method=…: 들어올 때 한 번만 쓰고 주소에서 지운다(기존 정책: 새로고침·뒤로 가기가 이후 선택을 덮어쓰지 않음).
 * - 지원하지 않거나 형식이 틀린 ticker: 기본 종목 SPY로 바꾸고 이유를 알린다(즉석 수집·분석 없음).
 * 종목이 바뀌면 분석·시세·차트 상태를 종목 단위로 새로 마운트한다 → 이전 종목의 늦은 응답이 새 종목 화면을 덮어쓰지 않는다.
 * 사용자가 고른 날짜(새 종목에서 유효하면)·방식·보조지표·보기 설정은 이어받는다.
 */
export default function Service() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const tickers = useTickers();
  const raw = params.get("ticker");
  const date = params.get("date"),
    method = params.get("method");
  const requestKey = date !== null || method !== null ? `${date}|${method}` : null;
  const wanted = raw === null ? DEFAULT_TICKER : normalizeTicker(raw);
  const list = tickers.list;
  const supported =
    wanted !== null && (wanted === DEFAULT_TICKER || !list || list.tickers.some((t) => t.ticker === wanted));
  const ticker = supported ? wanted : DEFAULT_TICKER;
  // 기본 종목이 아니면 지원 목록을 확인한 뒤 연다(목록을 못 받으면 백엔드 검증에 맡기고 연다).
  const waiting = ticker !== DEFAULT_TICKER && !list && tickers.status === "loading";
  const info: TickerInfo | null = list?.tickers.find((t) => t.ticker === ticker) ?? null;

  // 지원하지 않는 ticker 안내. 문구는 그릴 때 최신 지원 목록으로 만든다(목록이 늦게 와도 지원 종목을 정확히 적는다).
  const [notice, setNotice] = useState<{ ticker: string; raw: string } | null>(null);
  const carry = useRef<Carry>({ date: null, method: null, latest: true, enabled: null, view: null });

  // 종목별 화면 마운트 정보(이전 렌더의 정보로 상태를 고치는 React 패턴). 종목이 바뀌거나 주소에 새 조건이 오면 새로 마운트한다.
  const [mounted, setMounted] = useState(() => ({
    ticker,
    seq: 0,
    consumed: requestKey,
    initial: initialRequest(date, method),
    view: null as ViewPrefs | null,
    enabled: null as Indicator[] | null,
  }));
  // 다시 마운트할 때도 이 화면에서 고른 보기 설정·보조지표는 이어 준다(빠른 연속 전환 중에는 같은 종목으로 다시 마운트될 수 있다).
  if (!waiting && (mounted.ticker !== ticker || (requestKey !== null && requestKey !== mounted.consumed))) {
    setMounted({
      ticker,
      seq: mounted.seq + 1,
      consumed: requestKey,
      initial: initialRequest(date, method),
      view: carry.current.view,
      enabled: carry.current.enabled,
    });
  } else if (requestKey === null && mounted.consumed !== null) {
    setMounted({ ...mounted, consumed: null });
  }

  // 주소 정리: 쓴 조건(date·method)을 지우고 표준 주소로 둔다(SPY = /service, 그 밖 = ?ticker=대문자).
  // 지원하지 않는 종목은 SPY 주소로 바꾸고 이유를 알린다.
  const rendered = params.toString();
  useEffect(() => {
    if (waiting) return;
    // 이 렌더 뒤에 주소가 이미 바뀌었으면(빠른 연속 종목 전환) 오래된 정리로 새 주소를 덮어쓰지 않는다. 새 렌더가 다시 정리한다.
    if (new URLSearchParams(window.location.search).toString() !== rendered) return;
    if (!supported) {
      setNotice({ ticker: DEFAULT_TICKER, raw: raw ?? "" });
      setParams({}, { replace: true });
      return;
    }
    rememberTicker(ticker);
    const canonical = ticker === DEFAULT_TICKER ? null : ticker;
    if (requestKey !== null || raw !== canonical) setParams(canonical ? { ticker: canonical } : {}, { replace: true });
    // location.key: 같은 주소로 다시 이동해도(건너뛴 정리 뒤) 다시 정리한다.
  }, [location.key, waiting, supported]);

  function selectTicker(next: string) {
    // 지금 주소의 종목과 비교한다(빠르게 연속 전환하면 화면이 아직 이전 주소로 그려져 있을 수 있다).
    const live = normalizeTicker(new URLSearchParams(window.location.search).get("ticker"));
    if (next === live) return;
    const c = carry.current;
    const q = new URLSearchParams({ ticker: next });
    if (c.date && !c.latest) q.set("date", c.date);
    if (c.method) q.set("method", c.method);
    setNotice(null);
    navigate(`/service?${q}`);
  }

  return (
    <>
      <SiteHeader instrument={{ ticker, list, status: tickers.status, onSelect: selectTicker, onRetry: tickers.retry }} />
      {waiting ? (
        <div className="layout">
          <aside className="sidebar" aria-busy="true" />
          <main className="workspace">
            <div role="status" className="loading">
              <span className="spinner" />
              지원 종목을 확인하고 있어요.
            </div>
          </main>
        </div>
      ) : (
        <TickerWorkspace
          key={`${mounted.ticker}#${mounted.seq}`}
          ticker={mounted.ticker}
          info={info}
          initial={mounted.initial}
          view={mounted.view}
          enabled={mounted.enabled}
          notice={notice?.ticker === mounted.ticker ? unsupportedText(notice.raw, list) : null}
          onReport={(next) => {
            carry.current = { ...carry.current, ...next };
          }}
        />
      )}
    </>
  );
}

type WorkspaceProps = {
  ticker: string;
  info: TickerInfo | null;
  initial: InitialRequest | null;
  view: ViewPrefs | null;
  enabled: Indicator[] | null;
  notice: string | null;
  /** 종목을 바꿀 때 이어받을 선택을 알린다. 렌더 중에 바로 알린다(effect를 기다리면 아주 빠른 전환에서 직전 선택을 놓친다). */
  onReport: (carry: Partial<Carry>) => void;
};

/** 한 종목의 분석 화면(분석·시세·차트 상태). 종목이 바뀌면 Service가 새로 마운트한다. */
function TickerWorkspace({ ticker, info, initial, view, enabled, notice, onReport }: WorkspaceProps) {
  const analysis = useAnalysis(ticker, initial, { enabled: enabled ?? undefined });
  // 차트 기준일: 현재 분석 결과 → 마지막으로 성공한 분석 기준일(진행 중·실패 동안 유지) → (개발용) 저장본 기준일 → AI 데이터 최신일.
  // 시세는 이 날짜까지만 받는다. 요청 날짜와 다르면 WorkspacePanel이 그 사실을 표시한다.
  const displayDate =
    analysis.result?.query.date ??
    analysis.lastSuccessDate ??
    analysis.snapshot?.dataDate ??
    analysis.health?.date_end;
  const prices = usePriceData({
    symbol: ticker,
    displayDate,
    result: analysis.result,
    snapshot: analysis.snapshot,
    analysisSource: analysis.source,
  });
  const chart = useChartView(prices, analysis.result, displayDate, view);
  // 아직 요청을 보내기 전(막 마운트됨)이면 넘겨받은 조건을 그대로 이어 준다(빠른 연속 전환에서도 날짜·방식 유지).
  onReport({
    date: analysis.requested?.date ?? initial?.date ?? null,
    method: analysis.requested?.method ?? initial?.method ?? null,
    latest: analysis.requested ? analysis.latest : !initial?.date,
    enabled: analysis.enabled,
  });
  const meta = instrument(ticker, info);
  return (
    <div className="layout" data-ticker={ticker}>
      <InstrumentSidebar prices={prices} displayDate={chart.displayDate} instrument={meta} />
      <WorkspacePanel
        analysis={analysis}
        chart={chart}
        prices={prices}
        instrument={meta}
        notice={notice}
        initialView={view}
        onViewChange={(next) => onReport({ view: next })}
      />
    </div>
  );
}
