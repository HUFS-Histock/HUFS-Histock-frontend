import ServiceClosing from "../shared/ServiceClosing";
import MethodIntro from "./MethodIntro";
import AnalysisSteps from "./AnalysisSteps";
import SimilarityExample from "./SimilarityExample";
import IndicatorGuide from "./IndicatorGuide";

export default function Method() {
  return (
    <>
      <MethodIntro />
      <AnalysisSteps />
      <SimilarityExample />
      <IndicatorGuide />
      <ServiceClosing
        title="과거는 참고 자료입니다."
        description="유사한 시장에서도 다른 결과가 나타날 수 있습니다."
        footnote="본 분석은 가격 예측이나 투자 조언이 아니며, 투자 판단과 책임은 투자자 본인에게 있습니다."
      />
    </>
  );
}
