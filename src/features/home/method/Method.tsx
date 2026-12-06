import { useLayoutEffect } from "react";
import { useTickers } from "../../ticker/useTickers";
import { useServerInfo } from "../shared/useServerInfo";
import AfterWindow from "./AfterWindow";
import AnalysisSteps from "./AnalysisSteps";
import BaselineB2 from "./BaselineB2";
import CnnModel from "./CnnModel";
import DataPipeline from "./DataPipeline";
import MethodIntro from "./MethodIntro";
import MethodRules from "./MethodRules";
import { METHOD_SECTIONS } from "./MethodSection";
import MultiTicker from "./MultiTicker";
import ResearchResult from "./ResearchResult";
import RiskModel from "./RiskModel";
import Validity from "./Validity";

/** 분석 방법: 한눈 요약 → 1~9절(데이터 → B2 → CNN → 하이브리드 → 다중 종목 → 위험 → 이후 20거래일 → 연구 결과 → 타당성). */
export default function Method() {
  const { methods } = useServerInfo();
  const tickers = useTickers();
  // 다른 화면의 링크(/method#method-multi 등)나 주소 직접 입력으로 들어오면 처음 그린 뒤 한 번 그 절로 옮긴다(이용 가이드와 같은 방식).
  useLayoutEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <div className="portal-page">
      <header className="portal-page-head">
        <h1>분석 방법</h1>
        <p>미래를 단정하지 않고, 지금과 닮은 과거의 흐름과 그 뒤의 위험을 함께 보여 줍니다.</p>
        <nav className="method-nav" aria-label="분석 방법 목차" data-testid="method-nav">
          <ol>
            {METHOD_SECTIONS.map(([id, label], i) => (
              <li key={id}>
                <a href={`#${id}`}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>
      <div className="portal-grid">
        <div className="portal-main">
          <AnalysisSteps />
          <DataPipeline />
          <BaselineB2 />
          <CnnModel />
          <MethodRules />
          <MultiTicker list={tickers.list} status={tickers.status} />
          <RiskModel />
          <AfterWindow />
          <ResearchResult />
          <Validity />
        </div>
        <MethodIntro methods={methods} />
      </div>
    </div>
  );
}
