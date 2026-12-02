import GuideSideBar from "./GuideSideBar";
import ServiceClosing from "../shared/ServiceClosing";
import GuideIntro from "./GuideIntro";
import GuideDetail from "./GuideDetail";

const Guide = () => {
  return (
    <div className="guide-page">
      <GuideIntro />
      <div className="mx-auto w-[90%] max-w-348 grid gap-7 py-9 sm:py-12 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-12">
        <GuideSideBar />
        <GuideDetail />
      </div>
      <ServiceClosing />
    </div>
  )
}

export default Guide;
