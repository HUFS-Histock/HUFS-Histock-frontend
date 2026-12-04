import { Link, NavLink } from "react-router-dom";
import { Logo } from "../../util/Logo";

const MENU = [
  ["/", "홈"],
  ["/service", "시장 분석"],
  ["/guide", "이용 가이드"],
  ["/method", "분석 방법"],
] as const;

type Props = {
  /** 분석 화면에서만 분석 대상 표시줄을 보여 준다(검색 기능이 아니라 현재 종목 표시). */
  instrument?: boolean;
};

/** 모든 화면이 함께 쓰는 머리글: 로고 줄 + 주 메뉴(선택한 메뉴는 검은 밑줄). */
export function SiteHeader({ instrument = false }: Props) {
  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">
          <Logo size={40} />
          <span>HISTOCK</span>
        </Link>
        {instrument && (
          <div className="instrument-search">
            ⌕ <span>SPY · SPDR S&P 500</span>
          </div>
        )}
        <small>SPY · 20거래일 분석</small>
      </header>
      <nav className="global-nav" aria-label="주 메뉴">
        {MENU.map(([to, label]) => (
          // 문자열 className이면 NavLink가 "active"를 덧붙여 분석 화면의 활성 버튼 스타일과 겹친다. 함수로 넘겨 aria-current로만 표시한다.
          <NavLink key={to} to={to} end={to === "/"} className={() => "global-nav-link"}>
            {label}
          </NavLink>
        ))}
        <small>과거의 시장에서, 투자의 힌트를 찾다</small>
      </nav>
    </>
  );
}
