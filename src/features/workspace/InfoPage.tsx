import type { Health } from "../../lib/api";
import type { Instrument } from "../../lib/tickers";

/** 종목정보 탭: 종목 소개와 이 종목의 분석 구성(공통 CNN, 같은 종목 안 검색, 종목별 위험 추정). */
export function InfoPage({ instrument: t, health }: { instrument: Instrument; health: Health | null }) {
  return (
    <div className="text-page" data-testid="instrument-info">
      <h2>{t.fullName}</h2>
      <p>{t.description}</p>
      <p>
        히스톡은 {t.ticker}의 최근 20거래일 흐름과 비슷했던 {t.ticker} 자신의 과거 국면을 찾습니다. 패턴을 표현하는 CNN은
        SPY로 학습한 공통 모델을 모든 지원 종목이 함께 쓰고, 가격 데이터·임베딩·검색 후보·위험 통계는 종목마다 따로 계산합니다.
      </p>
      <p>
        CNN 입력 공포지수는 미국 VIX이고, 이후 20거래일 변동성·급락 위험(HAR-X)은 {t.harxVol ?? "종목별 변동성지수"}를
        입력으로 씁니다.
        {health?.status === "ok" && ` 분석 가능 기간은 ${health.date_start} ~ ${health.date_end}입니다.`}
      </p>
      <p>현재 지원 종목은 SPY, QQQ, NVDA입니다. 개별 주식은 같은 기준으로 평가한 4개 중 기준을 모두 통과한 NVDA만 지원합니다.</p>
    </div>
  );
}
