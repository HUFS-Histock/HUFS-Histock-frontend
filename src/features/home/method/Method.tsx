import MethodIntro from "./MethodIntro";
import AnalysisSteps from "./AnalysisSteps";
import SimilarityExample from "./SimilarityExample";
import IndicatorGuide from "./IndicatorGuide";
import ServiceClosing from "../shared/ServiceClosing";
import Footer from "../shared/Footer";
import HomeHeader from "../shared/HomeHeader";

export default function Method() {
  return (
    <div id="main" className="histock-home break-keep bg-white font-sans text-ink antialiased">
      <MethodIntro />
      <AnalysisSteps />
      <SimilarityExample />
      <IndicatorGuide />
      <ServiceClosing />
    </div>
  );
}
