import { instrument } from "../../../lib/tickers";
import type { TickerList } from "../../../lib/tickers";
import { tickerRows } from "../shared/supportedTickers";
import { MethodSection } from "./MethodSection";

/**
 * 4절 위험 분석: 서비스가 보여 주는 위험 지표의 뜻과 계산 기준.
 * AI src/eval/har.py(HAR-X OLS·로지스틱), src/search/engine.py query()(이웃 최대 10개·과거 평균 쪽 보정·0.75/0.25 결합),
 * config.yaml risk_eval.crash_combine·features.crash_mdd(이후 20거래일 최대낙폭 5%)와 같은 내용이다.
 */
export default function RiskModel({ list }: { list: TickerList | null }) {
  // 공통 5% 기준의 해석 한계는 활성화된 개별 주식이 있을 때 그 종목 이름으로 밝힌다(목록 밖 종목은 예로 들지 않음).
  const stocks = tickerRows(list)
    .filter((t) => instrument(t.ticker, t.info).kind === "미국 개별 주식")
    .map((t) => t.ticker);
  return (
    <MethodSection
      n={4}
      title="위험 분석"
      lead="위험 지표는 기준일까지의 데이터로 맞춘 통계 추정과, 닮은 과거 사례가 실제로 겪은 결과입니다. 확정된 예측이 아니며 종목마다 따로 계산합니다."
    >
      <p className="method-formula" aria-label="HAR-X 식">
        log σ<sub>이후 20일</sub> = b₀ + b₁·log RV<sub>1일</sub> + b₂·log RV<sub>5일</sub> + b₃·log RV<sub>22일</sub> + b₄·log 변동성지수
      </p>
      <div className="portal-rules">
        <article>
          <h3>변동성과 낙폭</h3>
          <dl className="portal-facts stacked" data-testid="method-risk-vol">
            <dd>
              <span>변동성 추정 (HAR-X)</span>
              <b>최근 1·5·22거래일 실현변동성(RV)과 종목 변동성지수로 이후 20거래일의 연율 변동성을 추정합니다. 계수는 기준일마다 그 종목의 과거 데이터로 다시 맞춥니다.</b>
            </dd>
            <dd>
              <span>실현변동성</span>
              <b>실제로 움직인 폭입니다. 일간 수익률의 표준편차를 연율로 나타냅니다.</b>
            </dd>
            <dd>
              <span>최대낙폭</span>
              <b>기간 중 가장 높았던 값에서 가장 크게 떨어진 비율입니다.</b>
            </dd>
          </dl>
        </article>
        <article>
          <h3>급락 확률과 수익률 범위</h3>
          <dl className="portal-facts stacked" data-testid="method-risk-crash">
            <dd>
              <span>급락 확률</span>
              <b>
                급락 = 이후 20거래일 최대낙폭 5% 이상. HAR-X 추정 75%와 유사 사례의 급락 비율(과거 평균 쪽으로 보정) 25%를 합칩니다. 기준이 모든
                종목에 같아, 평소 변동이 큰 {stocks.length > 0 ? `개별 주식(${stocks.join("·")})` : "종목"}은 급락으로 분류되는 기간이 많아 확률의 정보가
                제한적입니다.
              </b>
            </dd>
            <dd>
              <span>수익률 범위</span>
              <b>닮은 과거 사례 최대 10개의 실제 이후 20거래일 수익률 10·50·90 백분위입니다. 미래 예측값이나 통계적 신뢰구간이 아닙니다.</b>
            </dd>
          </dl>
          <p>사례 기반 변동성은 HAR-X 추정값과 다른 별도 지표입니다.</p>
        </article>
      </div>
    </MethodSection>
  );
}
