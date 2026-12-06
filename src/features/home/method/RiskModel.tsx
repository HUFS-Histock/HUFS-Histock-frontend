import IndicatorGuide from "./IndicatorGuide";
import { MethodSection } from "./MethodSection";

/**
 * 19-6 HAR-X와 위험 추정. AI src/eval/har.py(HAR-X OLS·로지스틱), src/search/engine.py query()(이웃 10개·α=20 축소·0.75/0.25 결합),
 * config.yaml risk_eval.crash_combine·features.crash_mdd와 같은 내용이다.
 */
export default function RiskModel() {
  return (
    <MethodSection
      n={6}
      title="HAR-X와 위험 추정"
      lead="위험 지표는 미래를 확정하는 예측이 아니라, 기준일까지의 데이터로 맞춘 통계 추정과 비슷했던 과거 사례의 결과 분포입니다. 모두 종목마다 따로 계산합니다."
    >
      <div className="portal-rules">
        <article>
          <h3>실현변동성과 HAR-X</h3>
          <p className="method-formula" aria-label="HAR-X 식">
            log σ<sub>이후 20일</sub> = b₀ + b₁·log RV<sub>1일</sub> + b₂·log RV<sub>5일</sub> + b₃·log RV<sub>22일</sub> + b₄·log 변동성지수
          </p>
          <ul className="method-bullets">
            <li>
              실현변동성(RV)은 실제 일간 로그수익률로 계산한 연율화(√252) 변동성입니다. HAR-X는 최근 1 · 5 · 22거래일 수익률 제곱 평균의
              제곱근을 씁니다.
            </li>
            <li>
              변동성지수 입력은 SPY가 VIX, QQQ가 VXN입니다. Phase 14의 2014~2021 롤링 검증 규칙으로 골랐고, 계수는 그 종목 자신의 데이터로
              맞춥니다.
            </li>
            <li>
              기준일마다 그날까지 결과가 확정된 날로만 계수를 다시 맞춥니다. 그런 날이 252거래일 미만인 초기 날짜는 HAR-X 없이 사례 기반
              값만 보여 줍니다.
            </li>
          </ul>
        </article>
        <article>
          <h3>급락 확률</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>급락 기준</span>
              <b>이후 20거래일 최대낙폭이 5% 이상이면 급락입니다(두 종목 같은 기준).</b>
            </dd>
            <dd>
              <span>HAR-X 추정</span>
              <b>위 HAR-X와 같은 입력의 로지스틱 회귀로 급락 확률을 구합니다.</b>
            </dd>
            <dd>
              <span>유사 사례 추정</span>
              <b>(이웃 10개 중 급락 수 + 20 × 과거 평균) ÷ (10 + 20) — 사례가 적은 만큼 과거 평균 쪽으로 당긴 값입니다.</b>
            </dd>
            <dd>
              <span>최종 확률</span>
              <b>0.75 × HAR-X + 0.25 × 유사 사례. HAR-X를 계산할 수 없는 날은 유사 사례 추정만 씁니다.</b>
            </dd>
          </dl>
          <p>
            비교 기준인 과거 평균은 기준일에 결과가 확정된 그 종목 전체 기간의 급락 비율입니다. QQQ는 변동성이 커 같은 5% 기준에서도 급락이 더
            흔합니다(Phase 14 데이터 전체 기간 약 33.5%, SPY 24.5%).
          </p>
        </article>
        <article>
          <h3>과거 사례 기반 통계</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>이후 20거래일 수익률 분포</span>
              <b>위험 통계 이웃(최대 10개)의 이후 20거래일 수익률 10 · 50 · 90 백분위</b>
            </dd>
            <dd>
              <span>최대낙폭</span>
              <b>이웃 사례 이후 20거래일 최대낙폭의 중앙값</b>
            </dd>
            <dd>
              <span>사례 기반 변동성</span>
              <b>이웃 사례 이후 20거래일 실현변동성의 로그 평균 — HAR-X 주 추정과 다른 값입니다.</b>
            </dd>
          </dl>
          <p>화면에 표시하는 사례(5개)와 위험 계산에 쓰는 이웃(최대 10개)은 다를 수 있습니다.</p>
        </article>
        <article>
          <h3>읽을 때 주의할 점</h3>
          <ul className="method-bullets">
            <li>변동성·급락 확률은 확정된 미래 예측이 아닌 추정값입니다. 급락 확률은 보정에 한계가 있습니다.</li>
            <li>
              Phase 14에서 QQQ의 급락 확률은 2022년 이후 실제 급락 비율(43.6%)보다 낮게 나왔습니다. 시장의 급락 빈도가 과거와 달라지면
              확률이 어긋날 수 있습니다.
            </li>
            <li>
              Phase 14(QQQ)에서 이웃의 수익률 범위는 과거 전체 분포보다 정확하지 않았고, 10~90 백분위 범위가 실제 결과를 포함한 비율도
              명목 80%보다 낮았습니다(66.6%). 신뢰구간이나 보장 범위로 읽지 마세요.
            </li>
          </ul>
        </article>
      </div>
      <IndicatorGuide />
    </MethodSection>
  );
}
