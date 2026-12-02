import { Link, NavLink, type NavLinkRenderProps } from "react-router-dom";
import { Logo } from "../../../util/Logo";

function navLinkClassName({ isActive: isSelected }: NavLinkRenderProps) {
  return `whitespace-nowrap ${isSelected ? "font-bold text-accent" : "text-muted"}`;
}

export default function HomeHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto w-[90%] max-w-348 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-3 py-4 sm:gap-x-7 lg:min-h-20 lg:grid-cols-[1fr_auto_auto] lg:gap-x-14">
        <Link className="inline-flex w-fit items-center gap-2 text-2xl font-extrabold tracking-tight text-[#171b21]" to="/">
          <Logo size={36} className="shrink-0"/>
          <span>HISTOCK</span>
        </Link>
        <nav className="col-span-2 row-start-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm sm:gap-x-10 lg:col-span-1 lg:row-start-auto lg:gap-x-14" aria-label="주 메뉴">
          <NavLink to="/" end className={navLinkClassName}>서비스 소개</NavLink>
          <NavLink to="/guide" className={navLinkClassName}>이용 가이드</NavLink>
          <NavLink to="/method" className={navLinkClassName}>분석 방법</NavLink>
        </nav>
        <Link className="ml-auto inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-3 py-3 text-sm font-bold whitespace-nowrap text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:px-5" to="/service">
          히스톡 바로가기
        </Link>
      </div>
    </header>
  );
}


