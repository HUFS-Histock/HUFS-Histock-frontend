import { Link } from "react-router-dom";
import { DEFAULT_TICKER, searchExample } from "../../../lib/tickers";
import type { TickersState } from "../../ticker/useTickers";
import { listNote, tickerNames, tickerRows } from "../shared/supportedTickers";

/**
 * 홈 '종목별 분석': 서버 목록의 지원 종목과 각 종목의 분석 화면 링크. 홈의 최신 분석은 기본 종목 SPY 그대로다.
 * 목록을 받기 전·못 받았을 때는 기본 종목 카드만 그린다(다른 종목을 짐작해 넣지 않음).
 * 가격 표 클래스(.portal-table)를 쓰지 않는다: 홈의 표는 최신 분석의 유사 사례 표 하나다.
 */
export default function TickerChoices({ tickers }: { tickers: TickersState }) {
  const rows = tickerRows(tickers.list);
  const note = listNote(tickers.status, tickers.list);
  return (
    <section className="portal-section" aria-labelledby="tickers-title" data-testid="home-tickers">
      <div className="portal-section-head">
        <h2 id="tickers-title">종목별 분석</h2>
        <small>{note ?? `지원 종목 ${tickerNames(tickers.list)} · 공통 CNN`}</small>
      </div>
      <p className="portal-lead">
        시장 분석 화면 머리글의 종목 검색창에서 티커나 종목명(예: {searchExample(tickers.list)})으로 종목을 바꿀 수 있습니다. 모든 지원 종목은 SPY로
        학습한 같은 CNN을 함께 쓰고, 과거 사례는 같은 종목의 과거에서만 찾으며, 위험은 종목마다 따로 추정합니다.
      </p>
      <ul className="home-tickers">
        {rows.map((t) => (
          <li key={t.ticker} data-ticker={t.ticker}>
            <p className="home-ticker-name">
              <b>{t.ticker}</b> {t.fullName}
              {t.ticker === DEFAULT_TICKER && <span className="portal-tag">홈 기본</span>}
            </p>
            <dl>
              <div>
                <dt>기초지수</dt>
                <dd>{t.underlying}</dd>
              </div>
              <div>
                <dt>과거 사례</dt>
                <dd>{t.ticker} 자신의 과거</dd>
              </div>
              <div>
                <dt>위험 추정</dt>
                <dd>HAR-X · {t.harx} 입력</dd>
              </div>
            </dl>
            <Link className="portal-button" to={t.href} data-testid={`home-open-${t.ticker.toLowerCase()}`}>
              {t.ticker} 시장 분석 열기
            </Link>
          </li>
        ))}
      </ul>
      <p className="footnote">
        목록에 없는 종목은 분석하지 않습니다. 시세 제공이 꺼진 환경(운영 서버 등)에서는 분석 화면의 차트를 가격 대신 AI 누적 수익률(시작값
        100)로 그립니다.
      </p>
    </section>
  );
}
