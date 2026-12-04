import { Outlet } from "react-router-dom";
import { SiteHeader } from "../header/SiteHeader";
import Footer from "./shared/Footer";

/** 홈·이용 가이드·분석 방법 공통 틀: 분석 화면과 같은 머리글·메뉴, 흰 바탕 본문, 바닥글. */
export default function HomeLayout() {
  return (
    <div className="portal-shell">
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <SiteHeader />
      <main id="main" className="portal">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
