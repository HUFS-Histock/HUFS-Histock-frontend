import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SiteHeader } from "../header/SiteHeader";
import { InstrumentSidebar } from "../instrument/InstrumentSidebar";
import { WorkspacePanel } from "../workspace/WorkspacePanel";
import { useAnalysis } from "../analysis/useAnalysis";
import type { AnalysisRequest } from "../analysis/useAnalysis";
import { useChartView } from "../chart/useChartView";
import { usePriceData } from "../chart/usePriceData";

/** 홈 '상세 분석 열기'가 넘긴 ?date=…&method=… 값. 형식이 틀리면 쓰지 않는다(범위·방식은 서버가 다시 검증). */
function initialRequest(params: URLSearchParams): AnalysisRequest | null {
  const date = params.get("date") ?? "",
    method = params.get("method") ?? "";
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && /^[a-z0-9_]{1,32}$/.test(method) ? { date, method } : null;
}

export default function Service() {
  const [params, setParams] = useSearchParams();
  // 넘겨받은 조건은 들어올 때 한 번만 쓰고 주소에서 지운다 → 새로고침·뒤로 가기·메뉴 이동이 사용자가 나중에 고른 조건을 덮어쓰지 않는다.
  const [initial] = useState(() => initialRequest(params));
  useEffect(() => {
    if (params.has("date") || params.has("method")) setParams({}, { replace: true });
  }, []);
  const analysis = useAnalysis(initial);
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
      <SiteHeader instrument />
      <div className="layout">
        <InstrumentSidebar prices={prices} displayDate={chart.displayDate} />
        <WorkspacePanel analysis={analysis} chart={chart} prices={prices} />
      </div>
    </>
  );
}


