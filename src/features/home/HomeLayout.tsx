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
                <main key={supportsPageSlide ? undefined : pathname} id="main" className="page-enter">
                    <Outlet />
                </main>
            </ViewTransition>
            <Footer />
        </div>
    )
}

export default HomeLayOut; 
