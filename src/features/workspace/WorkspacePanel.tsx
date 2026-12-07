import { useEffect, useRef, useState } from "react";
import type { Case } from "../../lib/api";
import { PanelHeading } from "./PanelHeading";
import { InfoPage } from "./InfoPage";
import { ChartToolbar } from "../chart/ChartToolbar";
import { CaseStrip } from "../chart/CaseStrip";
import { Chart } from "../chart/Chart";
import { SplitComparison } from "../chart/SplitComparison";
import { AfterFlows } from "../chart/AfterFlows";
import { RangeControls } from "../chart/RangeControls";
import { PanelFooter } from "../chart/PanelFooter";
import { AnalysisSection } from "../analysis/AnalysisSection";
import { CaseEvidence } from "../analysis/CaseEvidence";
import type { Indicator } from "../analysis/indicators";
import type { useAnalysis } from "../analysis/useAnalysis";
import type { useChartView } from "../chart/useChartView";
import type { PriceData } from "../chart/usePriceData";
import { useSecondsLeft } from "../../lib/useSecondsLeft";
import { priceDateText } from "../chart/priceData";
import type { Instrument } from "../../lib/tickers";

/** 종목을 바꿔도 이어지는 화면 보기 설정(탭, AI 보조지표 표시, 차트 종류·기간·Top 5 비교·이후 구간 표시). */
export type ViewPrefs = {
  tab: string;
  showAI: boolean;
  chartType: "candle" | "line";
  period: number;
  compare: boolean;
  showAfter: boolean;
};

type Props = {
  analysis: ReturnType<typeof useAnalysis>;
  chart: ReturnType<typeof useChartView>;
  prices: PriceData;
  instrument: Instrument;
  /** 종목 주소 안내(지원하지 않는 ticker를 기본 종목으로 바꾼 이유 등). */
  notice?: string | null;
  initialView?: ViewPrefs | null;
  onViewChange?: (view: ViewPrefs) => void;
};

/** 메인 워크스페이스: 탭 전환과 차트·AI 분석 패널을 구성한다. */
export function WorkspacePanel({ analysis, chart, prices, instrument, notice = null, initialView = null, onViewChange }: Props) {
  const [tab, setTab] = useState(initialView?.tab ?? "chart");
  const [showAI, setShowAI] = useState(initialView?.showAI ?? false),
    [picker, setPicker] = useState(false);
  // 종목 전환 때 이어받을 보기 설정을 렌더 중에 알린다(부모의 ref만 바꾼다).
  onViewChange?.({
    tab,
    showAI,
    chartType: chart.chartType,
    period: chart.period,
    compare: chart.compare,
    showAfter: chart.showAfter,
  });
  const content = useRef<HTMLElement>(null);
  const caseStrip = useRef<HTMLDivElement>(null);

  // 보조지표 선택창이 열려 있으면 Escape는 선택창만 닫는다(캡처 단계에서 먼저 처리하고 비교 해제로 전달하지 않음).
  useEffect(() => {
    if (!picker) return;
    const handle = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      setPicker(false);
    };
    document.addEventListener("keydown", handle, true);
    return () => document.removeEventListener("keydown", handle, true);
  }, [picker]);
  useEffect(() => {
    if (!chart.selected) return;
    caseStrip.current?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [chart.selected]);

  const priceWait = useSecondsLeft(prices.status.kind === "error" ? prices.status.retryUntil : null);
  const priceDateNote = priceDateText(prices, chart.displayDate, analysis.health);
  // 요청한 분석 날짜와 차트 날짜가 다를 때(진행 중·실패) 차트가 어느 기준인지 밝힌다.
  const pending = analysis.requested;
  const dateNote =
    pending && chart.displayDate && pending.date !== chart.displayDate && (analysis.busy || analysis.error)
      ? analysis.busy
        ? `${pending.date} 분석 중 · 차트는 이전 기준일`
        : `${pending.date} 분석 실패 · 차트는 ${analysis.lastSuccessDate === chart.displayDate ? "마지막으로 성공한 분석 기준일" : "기본 기준일"}`
      : null;

  function applyIndicators(next: Indicator[]) {
    analysis.setEnabled(next);
    setShowAI(true);
    chart.compareTop5();
  }
  function selectCase(c: Case) {
    chart.selectCase(c);
    setTab("chart");
  }
  function toggleFullscreen() {
    if (document.fullscreenElement)
      void document
        .exitFullscreen()
        .catch(() => analysis.setError("전체 화면을 종료하지 못했습니다."));
    else
      void content.current
        ?.requestFullscreen()
        .catch(() =>
          analysis.setError(
            "이 브라우저에서는 전체 화면을 사용할 수 없습니다.",
          ),
        );
  }

  return (
    <main ref={content} className="workspace">
      <section className="panel">
        <PanelHeading
          tab={tab}
          selected={chart.selected}
          selectedRank={chart.selectedRank}
          displayDate={chart.displayDate}
          onSelectTab={setTab}
          onBackToSingle={chart.clearSelection}
        />
        {notice && (
          <p className="notice ticker-notice" data-testid="ticker-notice" role="status">
            {notice}
          </p>
        )}
        {analysis.dateNotice && (
          <p className="notice ticker-notice" data-testid="ticker-date-notice" role="status">
            {analysis.dateNotice}
          </p>
        )}
        {tab === "info" && !chart.selected ? (
          <InfoPage instrument={instrument} health={analysis.health} />
        ) : (
          <div className="panel-body">
            <ChartToolbar
              picker={picker}
              onTogglePicker={setPicker}
              showAI={showAI}
              enabled={analysis.enabled}
              onApplyIndicators={applyIndicators}
              chartType={chart.chartType}
              onChartTypeChange={chart.setChartType}
              canCandle={!!chart.current20}
              onToggleFullscreen={toggleFullscreen}
            />
            <div className="ohlc">
              <time>{chart.displayDate ?? "데이터 조회 중"}</time>
              {dateNote && (
                <span className="chart-date-note" data-testid="chart-date-note" data-state={analysis.status}>
                  {dateNote}
                </span>
              )}
              <span
                className="snapshot-label"
                data-testid="price-source"
                data-status={prices.status.kind}
                data-consistency={
                  prices.consistency.checked ? (prices.consistency.mismatched.length ? "mismatch" : "ok") : "unchecked"
                }
                title={
                  prices.status.kind === "api"
                    ? [
                        `${prices.status.series.adjustmentNote} 받은 시각 ${prices.status.series.fetchedAt}`,
                        prices.consistency.summary,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : undefined
                }
              >
                {prices.labels.badge}
              </span>
            </div>
            {(chart.compare || chart.selected) && analysis.result && (
              <CaseStrip
                cases={analysis.result.cases}
                selected={chart.selected}
                hovered={chart.hovered}
                onHover={chart.hoverCase}
                onSelect={selectCase}
                stripRef={caseStrip}
                afterToggle={chart.afterAvailable ? { on: chart.showAfter, onToggle: () => chart.setShowAfter(!chart.showAfter) } : null}
              />
            )}
            {chart.selected ? (
              <>
                <SplitComparison
                  selected={chart.selected}
                  displayDate={chart.displayDate}
                  prices={prices}
                  result={analysis.result}
                  chartType={chart.chartType}
                  pastAfter={chart.afterSpec(chart.selected.date, "past")}
                  currentAfter={chart.afterSpec(chart.displayDate, "current")}
                />
                {chart.afterOn && analysis.result && (
                  <AfterFlows
                    cases={analysis.result.cases}
                    afterFor={prices.afterFor}
                    neighbors={analysis.result.risk.n_neighbors}
                    selectedDate={chart.selected.date}
                  />
                )}
                <CaseEvidence
                  selected={chart.selected}
                  result={analysis.result}
                  queryDate={chart.displayDate}
                />
              </>
            ) : (
              <>
                <Chart
                  resetKey={chart.resetKey}
                  candles={chart.usableCandles}
                  history={chart.historyCandles}
                  path={analysis.result?.query.path}
                  after={chart.afterSpec(chart.displayDate, "current")}
                  comparison={
                    chart.hovered
                      ? {
                          candles: chart.pastCandles(chart.hovered),
                          path: chart.hovered.path,
                          date: chart.hovered.date,
                          after: chart.afterSpec(chart.hovered.date, "past"),
                        }
                      : null
                  }
                  single
                  type={chart.chartType}
                  title="현재"
                  averages={chart.chartCount > 20 && !chart.hovered}
                  emptyNote={prices.emptyNoteFor(chart.displayDate)}
                />
                <RangeControls
                  available={chart.availablePeriods}
                  activeValue={chart.compare || chart.hovered ? 20 : chart.activePeriod}
                  onPick={chart.pickPeriod}
                />
                {chart.afterOn && chart.compare && analysis.result && (
                  <AfterFlows
                    cases={analysis.result.cases}
                    afterFor={prices.afterFor}
                    neighbors={analysis.result.risk.n_neighbors}
                    selectedDate={null}
                  />
                )}
              </>
            )}
            {prices.labels.notice && (
              <p className="notice price-notice" data-testid="price-notice" aria-live="polite">
                {prices.labels.notice}
                {prices.labels.retry && (
                  <button
                    type="button"
                    aria-disabled={priceWait > 0 || undefined}
                    onClick={() => {
                      if (priceWait === 0) prices.retry();
                    }}
                  >
                    {priceWait > 0 ? `시세 다시 불러오기 (${priceWait}초 후)` : "시세 다시 불러오기"}
                  </button>
                )}
              </p>
            )}
            {priceDateNote && (
              <p className="notice price-notice" data-testid="price-date-note">
                {priceDateNote}
              </p>
            )}
            {showAI && !chart.selected && (
              <AnalysisSection
                health={analysis.health}
                methods={analysis.methods}
                busy={analysis.busy}
                error={analysis.error}
                retryUntil={analysis.retryUntil}
                result={analysis.result}
                date={analysis.date}
                method={analysis.method}
                source={analysis.source}
                snapshot={analysis.snapshot}
                enabled={analysis.enabled}
                onDateChange={analysis.setDate}
                onMethodChange={analysis.setMethod}
                onSearch={(d, m) => void analysis.load(d, m, true)}
                onUseSnapshot={analysis.applySnapshot}
                onHide={() => {
                  setShowAI(false);
                  chart.resetComparison();
                }}
                onCompare={() => {
                  chart.enterCompare();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onHover={chart.hoverCase}
                onSelect={selectCase}
              />
            )}
            <PanelFooter
              instrument={instrument}
              displayDate={chart.displayDate}
              priceText={prices.labels.footer}
              source={analysis.source}
              hasAnalysis={!!analysis.result || analysis.busy}
            />
          </div>
        )}
      </section>
    </main>
  );
}
