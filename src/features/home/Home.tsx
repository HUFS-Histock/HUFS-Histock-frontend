import { Link } from "react-router-dom";
import HomeAside from "./landing/HomeAside";
import MarketOverview from "./landing/MarketOverview";
import { analysisExample as ex } from "./shared/analysisExample";
import { CaseTable } from "./shared/CaseTable";
import { useServerInfo } from "./shared/useServerInfo";

/** 홈: 분석 예시 중심의 포털 화면(메인 + 오른쪽 보조 영역). */
export default function Home() {
  const { health, methods, failed } = useServerInfo();
  return (
    <div className="portal-grid">
      <div className="portal-main">
        <MarketOverview health={health} failed={failed} />
        <section className="portal-section" aria-labelledby="cases-title">
          <div className="portal-section-head">
            <h2 id="cases-title">
              <Link to="/service">
                과거 유사 시장 사례 <span aria-hidden="true">›</span>
              </Link>
            </h2>
            <small>예시 · {ex.label} · 표시 5개 / 위험 통계 {ex.neighbors}개</small>
          </div>
          <CaseTable caption={`SPY ${ex.date} 하이브리드 분석의 유사 사례 Top 5(예시)`} />
          <p className="footnote">
            이후 20거래일 수익률과 최대낙폭은 각 사례 기준일 다음 20거래일의 실제 결과입니다. 유사도는 상승 확률이 아닙니다. 예시는 {ex.source}에서 옮긴 값이며, 분석 화면은 현재 AI 설정과 데이터로 다시 계산하므로 값이 다를 수 있습니다.
          </p>
        </section>
      </div>
      <HomeAside health={health} methods={methods} failed={failed} />
    </div>
  );
}
