import HomeHeader from "./shared/HomeHeader"
import Footer from "./shared/Footer"
import { ViewTransition } from "react"
import { Outlet, useLocation } from "react-router-dom"

const HomeLayOut = ()=>{
    const { pathname } = useLocation();
    const supportsPageSlide = typeof document.startViewTransition === "function"
        && CSS.supports("selector(::view-transition-new(.page-slide))");

    return (
         <div className="histock-home break-keep bg-white font-sans text-ink antialiased">
            <a className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-4" href="#main">본문 바로가기</a>
            <HomeHeader />
            <ViewTransition default="none" update={supportsPageSlide ? "page-slide" : "none"}>
                {/* key 값이 필요한 이유: 슬라이드 미지원 브라우저에서 CSS 애니메이션을 다시 재생하기 위함이다. */}
                {/* 기존에는 클래스가 그대로라서 이미 끝난 애니메이션은 다시 시작되지 않으나, pathname을 넣어주면 경로가 바뀔때마다 React가 main을 새로 만들고 애니메이션이 재생된다. */}
                {/* 슬라이드를 지원하는 브라우저에서는 ViewTransition이 본문 변경을 애니메이션으로 처리해서 key를 undefined로 둔다 */}
                <main key={supportsPageSlide ? undefined : pathname} id="main" className="page-enter">
                    <Outlet />
                </main>
            </ViewTransition>
            <Footer />
        </div>
    )
}

export default HomeLayOut; 
