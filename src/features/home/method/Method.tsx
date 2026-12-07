import { useLayoutEffect } from "react";
import { useTickers } from "../../ticker/useTickers";
import { useServerInfo } from "../shared/useServerInfo";
import AfterFlow from "./AfterFlow";
import AiStructure from "./AiStructure";
import DataPipeline from "./DataPipeline";
import MethodIntro from "./MethodIntro";
import { METHOD_SECTIONS } from "./methodSections";
import RiskModel from "./RiskModel";
import SearchMethods from "./SearchMethods";

/**
 * 분석 방법: 서비스가 제공하는 분석의 원리만 1~5절로 설명한다(데이터 → 유사 시장 분석 → AI 분석 구조 → 위험 분석 → 이후 흐름).
 * 연구 결과·판정·실험 수치는 화면에 두지 않는다(연구 보고서에 있음). 지원 종목은 서버 목록을 따른다.
 */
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
            {METHOD_SECTIONS.map(({ id, label }, i) => (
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
          <DataPipeline />
          <SearchMethods />
          <AiStructure list={tickers.list} status={tickers.status} />
          <RiskModel list={tickers.list} />
          <AfterFlow />
        </div>
        <MethodIntro methods={methods} list={tickers.list} />
      </div>
    </div>
  );
}
