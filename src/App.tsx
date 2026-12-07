import { useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import Home from "./features/home/Home";
import Service from "./features/service/Service";
import Guide from "./features/home/guide/Guide";
import Method from "./features/home/method/Method";
import HomeLayOut from "./features/home/HomeLayout";

/**
 * 메뉴·링크로 다른 화면에 들어가면 맨 위에서 시작한다. 뒤로 가기는 브라우저 복원에 맡기고, #앵커는 해당 화면이 처리한다.
 * layout effect: 화면 전환(View Transition) 중에는 일반 effect가 전환이 끝난 뒤 실행되어, 새 본문이 이전 스크롤 위치로
 * 들어왔다가 끝나고 맨 위로 튀므로 새 본문을 찍기 전에 옮긴다.
 */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    if (type !== "POP" && !hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash, type]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<HomeLayOut/>}>
          <Route path="/" element={<Home/>}/>
          <Route path="/guide" element={<Guide/>}/>
          <Route path="/method" element={<Method/>}/>
        </Route>
        <Route path="/index.html" element={<Navigate to="/" replace />} />
        <Route path="/service" element={<Service/>}/>
        {/* 없는 주소는 빈 화면 대신 홈으로 보낸다(운영 Caddy는 모든 경로에 index.html을 준다). */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
