import { useLayoutEffect } from "react";
import GuideDetail from "./GuideDetail";
import GuideIntro from "./GuideIntro";
import GuideSideBar from "./GuideSideBar";

const Guide = () => {
  // 다른 화면의 링크(/guide#chart)나 주소 직접 입력으로 들어오면 브라우저 기본 앵커 이동이 일어나지 않으므로,
  // 처음 그린 뒤 한 번 해당 단계로 옮긴다. 목차 링크는 브라우저 기본 이동(부드러운 스크롤)을 그대로 쓴다.
  // layout effect: 화면 전환(View Transition) 중에도 새 본문을 찍기 전에 옮긴다(일반 effect는 전환이 끝난 뒤 실행됨).
  useLayoutEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <div className="portal-page guide-page">
      <GuideIntro />
      <div className="portal-guide">
        <GuideSideBar />
        <GuideDetail />
      </div>
    </div>
  );
};

export default Guide;
