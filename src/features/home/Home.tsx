import { Link } from "react-router-dom";
import { methodLabel } from "../analysis/methods";
import { useTickers } from "../ticker/useTickers";
import HomeAside from "./landing/HomeAside";
import MarketOverview from "./landing/MarketOverview";
import TickerChoices from "./landing/TickerChoices";
import { CaseTable } from "./shared/CaseTable";
import { serviceHref, useLatestAnalysis } from "./shared/useLatestAnalysis";

/**
 * 홈: 연결된 AI 서버의 최신 정상 분석 결과를 보여 주는 포털 화면(메인 + 오른쪽 보조 영역).
 * 최신 분석은 기본 종목 SPY다. 지원 종목(서버 목록)의 나머지는 '종목별 분석'에서 분석 화면으로 연다.
 * 지원 종목 목록은 한 번 받아(머리글 검색창과 같은 캐시) 상단 요약·종목 카드·오른쪽 개요가 함께 쓴다.
 */
export default function Home() {
  const latest = useLatestAnalysis();
  const tickers = useTickers();
  const { result, health, methods } = latest;
  const href = serviceHref(result?.query.date, result?.method);
  return (
    <div className="portal-grid">
      <div className="portal-main">
        <MarketOverview latest={latest} href={href} tickers={tickers} />
        <section className="portal-section" aria-labelledby="cases-title" aria-busy={latest.status === "loading"}>
          <div className="portal-section-head">
            <h2 id="cases-title">
              <Link to={href}>
                과거 유사 시장 사례 <span aria-hidden="true">›</span>
              </Link>
            </h2>
            <small data-testid="home-cases-meta">
              {result
                ? `${methodLabel(result.method)} · ${result.query.date} · 표시 ${result.cases.length}개 / 위험 통계 ${result.risk.n_neighbors}개`
                : latest.status === "error"
                  ? "최신 분석을 불러오지 못했습니다"
                  : "최신 분석을 불러오는 중"}
            </small>
          </div>
          {result ? (
            <CaseTable
              caption={`SPY ${result.query.date} ${methodLabel(result.method)} 분석의 유사 사례 Top ${result.cases.length}`}
              rows={result.cases.map((c) => ({
                date: c.date,
                similarity: c.similarity,
                returnRate: c.fwd_return_20d,
                maxDrawdown: c.fwd_max_drawdown_20d,
              }))}
            />
          ) : (
            <p className="empty-note" data-testid="home-cases-empty">
              {latest.status === "error" ? "위의 다시 시도로 최신 분석을 불러올 수 있습니다." : "과거의 비슷한 시장을 찾고 있어요."}
            </p>
          )}
          <p className="footnote">
            과거 사례는 같은 종목(SPY)의 과거에서만 찾습니다. 이후 20거래일 수익률과 최대낙폭은 각 사례 기준일 다음 20거래일의 실제
            결과이며, 유사도는 상승 확률이 아닙니다.
            {result && " 분석 화면과 같은 서버 결과이며, 상세 분석에서 사례별 근거를 볼 수 있습니다."}
          </p>
        </section>
        <TickerChoices tickers={tickers} />
      </div>
      <HomeAside health={health} methods={methods} result={result} failed={latest.status === "error" && !health} tickers={tickers} />
    </div>
  );
}
