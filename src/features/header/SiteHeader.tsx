import { Link, NavLink } from "react-router-dom";
import { Logo } from "../../util/Logo";
import { TickerSearch } from "./TickerSearch";
import { serviceMenuHref } from "../ticker/lastTicker";
import type { TickerSearchProps } from "./TickerSearch";

const MENU = [
  ["/", "홈"],
  ["/service", "시장 분석"],
  ["/guide", "이용 가이드"],
  ["/method", "분석 방법"],
] as const;

type Props = {
  /** 분석 화면에서만 종목 검색창을 보여 준다(지원 종목 SPY·QQQ 사이를 오간다). */
  instrument?: TickerSearchProps;
};

/** 모든 화면이 함께 쓰는 머리글: 로고 줄 + 주 메뉴(선택한 메뉴는 검은 밑줄). */
export function SiteHeader({ instrument }: Props) {
  return (
    <>
      <header className={`site-header${instrument ? " with-search" : ""}`}>
        <Link to="/" className="brand">
          <Logo size={40} />
          <span>HISTOCK</span>
        </Link>
        {instrument && <TickerSearch {...instrument} />}
        <small>미국 ETF · 20거래일 분석</small>
      </header>
      <nav className="global-nav" aria-label="주 메뉴">
        {MENU.map(([to, label]) => (
          // 문자열 className이면 NavLink가 "active"를 덧붙여 분석 화면의 활성 버튼 스타일과 겹친다. 함수로 넘겨 aria-current로만 표시한다.
          // '시장 분석'은 마지막으로 본 종목의 주소로 간다(SPY는 /service).
          <NavLink key={to} to={to === "/service" ? serviceMenuHref() : to} end={to === "/"} className={() => "global-nav-link"}>
            {label}
          </NavLink>
        ))}
        <small>과거의 시장에서, 투자의 힌트를 찾다</small>
      </nav>
    </>
  );
}
