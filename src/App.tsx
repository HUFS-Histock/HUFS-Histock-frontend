import { SiteHeader } from "./features/header/SiteHeader";
import { MarketNav } from "./features/header/MarketNav";
import { InstrumentSidebar } from "./features/instrument/InstrumentSidebar";
import { WorkspacePanel } from "./features/workspace/WorkspacePanel";
import { useAnalysis } from "./features/analysis/useAnalysis";
import { useChartView } from "./features/chart/useChartView";
import { usePriceData } from "./features/chart/usePriceData";

export default function App() {
  const analysis = useAnalysis();
  // 차트 기준일: 현재 분석 결과 → 마지막으로 성공한 분석 기준일(진행 중·실패 동안 유지) → (개발용) 저장본 기준일 → AI 데이터 최신일.
  // 시세는 이 날짜까지만 받는다. 요청 날짜와 다르면 WorkspacePanel이 그 사실을 표시한다.
  const displayDate =
    analysis.result?.query.date ??
    analysis.lastSuccessDate ??
    analysis.snapshot?.dataDate ??
    analysis.health?.date_end;
  const prices = usePriceData({
    displayDate,
    result: analysis.result,
    snapshot: analysis.snapshot,
    analysisSource: analysis.source,
  });
  const chart = useChartView(prices, analysis.result, displayDate);
  return (
    <>
      <SiteHeader />
      <MarketNav />
      <div className="layout">
        <InstrumentSidebar prices={prices} displayDate={chart.displayDate} />
        <WorkspacePanel analysis={analysis} chart={chart} prices={prices} />
      </div>
    </>
  );
}
