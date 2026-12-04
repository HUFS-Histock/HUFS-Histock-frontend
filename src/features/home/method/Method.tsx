import { useServerInfo } from "../shared/useServerInfo";
import AnalysisSteps from "./AnalysisSteps";
import IndicatorGuide from "./IndicatorGuide";
import MethodIntro from "./MethodIntro";
import MethodRules from "./MethodRules";
import SimilarityExample from "./SimilarityExample";

export default function Method() {
  const { methods } = useServerInfo();
  return (
    <div className="portal-page">
      <header className="portal-page-head">
        <h1>분석 방법</h1>
        <p>미래를 단정하지 않고, 지금과 닮은 과거의 흐름과 그 뒤의 위험을 함께 보여 줍니다.</p>
      </header>
      <div className="portal-grid">
        <div className="portal-main">
          <AnalysisSteps />
          <SimilarityExample />
          <MethodRules />
          <IndicatorGuide />
        </div>
        <MethodIntro methods={methods} />
      </div>
    </div>
  );
}
