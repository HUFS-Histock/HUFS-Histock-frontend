import { Link } from "react-router-dom";
import { Logo } from "../../util/Logo";

export function SiteHeader() {
  return (
    <header className="site-header">
      <a href="/" className="brand">
        <Logo size={40} />
        <span>HISTOCK</span>
      </a>
      <div className="instrument-search">
        ⌕ <span>SPY · SPDR S&P 500</span>
      </div>
      <small>SPY · 20거래일 분석</small>
      <Link to="/" className="site-home-link">
        <span aria-hidden="true">←</span> 홈으로 이동
      </Link>
    </header>
  );
}
