import { AfterWindowDiagram } from "../shared/AfterWindowDiagram";
import { MethodSection } from "./MethodSection";

/**
 * 4절 위험 추정과 이후 20거래일(이전 6절 HAR-X·위험 + 7절 이후 20거래일).
 * AI src/eval/har.py(HAR-X OLS·로지스틱), src/search/engine.py query()(이웃 10개·α=20 축소·0.75/0.25 결합),
 * config.yaml risk_eval.crash_combine·features.crash_mdd, path_after(표시 전용)와 같은 내용이다.
 */
export default function RiskModel() {
  return (
    <MethodSection
      n={4}
      title="위험 추정과 이후 20거래일"
      lead="위험 지표는 확정된 예측이 아니라, 기준일까지의 데이터로 맞춘 통계 추정과 닮은 과거 사례의 실제 결과입니다. 모두 종목별로 계산합니다."
    >
      <p className="method-formula" aria-label="HAR-X 식">
        log σ<sub>이후 20일</sub> = b₀ + b₁·log RV<sub>1일</sub> + b₂·log RV<sub>5일</sub> + b₃·log RV<sub>22일</sub> + b₄·log 변동성지수
      </p>
      <div className="portal-rules">
        <article>
          <h3>위험 지표</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>변동성 추정 (HAR-X)</span>
              <b>
                최근 1·5·22거래일 실현변동성과 종목 변동성지수(SPY VIX, QQQ·NVDA VXN)로 이후 20거래일 연율 변동성을 추정합니다. 계수는 기준일마다 그 종목의
                결과가 확정된 날로만 다시 맞춥니다(252일 미만이면 사례 기반 값만 표시).
              </b>
            </dd>
            <dd>
              <span>급락 확률</span>
              <b>
                급락 = 이후 20거래일 최대낙폭 5% 이상. 0.75 × HAR-X 로지스틱 + 0.25 × 유사 사례 추정(이웃 10개의 급락 비율을 과거 평균 쪽으로 당긴 값).
              </b>
            </dd>
            <dd>
              <span>수익률 범위 · 사례 변동성</span>
              <b>
                이웃 최대 10개의 이후 20거래일 수익률 10·50·90 백분위와 실현변동성. 사례 기반 변동성은 HAR-X 값과 다르고, 이웃 수는 화면의 사례 5개와
                다를 수 있습니다.
              </b>
            </dd>
          </dl>
        </article>
        <article>
          <h3>이후 20거래일</h3>
          <AfterWindowDiagram />
          <ul className="method-bullets">
            <li>과거 사례의 이후 20거래일은 실제 관측값입니다(실제 거래일, D0 종가 대비). 현재는 관측된 날까지만 그리고, 최신 기준일은 비워 둡니다.</li>
            <li>이 흐름은 화면 표시 전용이며 검색·위험 계산에 쓰지 않습니다. Top 5 범위·중앙값은 예측이나 신뢰구간이 아닙니다.</li>
            <li>흐름의 마지막 값·최대낙폭이 같은 응답의 20거래일 결과와 맞을 때만 그리고, 시세가 0.1%p 넘게 어긋나면 대체 표시로 바꿉니다.</li>
          </ul>
        </article>
      </div>
    </MethodSection>
  );
}
