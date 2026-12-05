import { useEffect, ViewTransition } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { SiteHeader } from "../header/SiteHeader";
import Footer from "./shared/Footer";

/**
 * 페이지 전환(View Transition API + view-transition-class)을 쓸 수 있는 브라우저인지. 한 번만 판단한다.
 * 팀원 구현(1cdef71)과 같은 조건이다.
 */
const SUPPORTS_PAGE_SLIDE =
  typeof document !== "undefined" &&
  typeof document.startViewTransition === "function" &&
  typeof CSS !== "undefined" &&
  CSS.supports("selector(::view-transition-new(.page-rise))");

/**
 * 홈·이용 가이드·분석 방법 공통 틀: 분석 화면과 같은 머리글·메뉴, 흰 바탕 본문, 바닥글.
 * 화면을 옮길 때 머리글·메뉴·바닥글은 그대로 두고 본문(main)만 움직인다.
 * - 지원 브라우저: React Router가 주소 변경을 startTransition으로 감싸므로 ViewTransition이 바뀐 본문을
 *   page-rise(이전 본문은 살짝 위로 올라가며 사라지고 새 본문은 아래에서 올라오며 나타남)로 전환한다. 좌우 이동은 없다.
 * - 미지원 브라우저: 경로마다 main을 새로 만들어 CSS 진입 애니메이션(page-appear)을 다시 재생한다.
 *   라우트 화면은 경로가 바뀌면 어차피 새로 마운트되고, 분석 결과는 모듈 캐시(searchCache)에 있어 초기화되지 않는다.
 * 동작 줄이기 설정이면 둘 다 움직이지 않는다(style.css). 시장 분석(/service)은 이 틀 밖이라 전환이 없다.
 */
export default function HomeLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // 전환이 시작돼 React가 이전 화면을 찍는 동안(수십 ms)에는 React가 클릭을 처리하지 않아, 그때 누른 메뉴 링크는
  // 기본 동작(문서를 새로 엶)으로 넘어간다 → 페이지가 새로 열려 캐시가 사라지고 health·methods·search를 다시 받는다.
  // React 처리가 끝난 뒤(document 버블 단계)에도 아무도 막지 않은 이 틀 안의 내부 화면 이동 클릭이면 막고 라우터로 옮긴다.
  // 같은 화면 안의 #앵커(가이드 목차), 새 창·다운로드·보조 키 클릭, 외부 주소는 건드리지 않는다.
  useEffect(() => {
    if (!SUPPORTS_PAGE_SLIDE) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a || !a.closest(".portal-shell") || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      e.preventDefault();
      navigate(url.pathname + url.search + url.hash);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [navigate]);
  return (
    <div className="portal-shell">
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <SiteHeader />
      <ViewTransition default="none" update={SUPPORTS_PAGE_SLIDE ? "page-rise" : "none"}>
        <main key={SUPPORTS_PAGE_SLIDE ? undefined : pathname} id="main" className="portal page-enter">
          <Outlet />
        </main>
      </ViewTransition>
      <Footer />
    </div>
  );
}
