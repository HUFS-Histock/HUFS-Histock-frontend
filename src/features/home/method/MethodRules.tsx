import { DIFFERENT_SD, SIMILAR_SD } from "../../analysis/evidence";

/** AI search/explain.py FEATURES와 같은 순서·이름. 분석 화면의 지표 비교 표에 이 8개가 나온다. */
const FEATURES: [string, string][] = [
  ["VIX", "S&P 500 옵션으로 본 공포지수"],
  ["최근 20일 변동성", "SPY 일간 수익률의 연율화 변동성"],
  ["최근 20일 수익률", "SPY 20거래일 누적 수익률"],
  ["1년 고점 대비", "최근 1년 최고가 대비 하락 폭"],
  ["VIX 기간구조", "VIX ÷ VIX3M(1 이상이면 단기 불안이 큼)"],
  ["2년 금리", "미국 국채 2년 금리"],
  ["장단기 금리차", "10년 금리 − 2년 금리"],
  ["물가상승률", "CPI 전년 대비(발표 당시 최초 공개값)"],
];

/** 분석 방법: 유사도를 만드는 방식과 현재·과거 지표 비교의 판단 기준. */
export default function MethodRules() {
  return (
    <section className="portal-section" aria-labelledby="method-rules">
      <div className="portal-section-head">
        <h2 id="method-rules">유사도와 지표 비교의 기준</h2>
      </div>
      <div className="portal-rules">
        <article>
          <h3>유사도 계산</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>통계 요약 (B2)</span>
              <b>20거래일 동안 시장 특징 12개의 평균 · 표준편차 · 마지막 값을 비교합니다.</b>
            </dd>
            <dd>
              <span>CNN 패턴 (E7)</span>
              <b>장기 수준 특징을 포함한 16개 입력을 CNN으로 요약해 비교합니다. 2021년까지 학습한 모델 3개(seed)의 유사도 평균입니다.</b>
            </dd>
            <dd>
              <span>하이브리드 (기본)</span>
              <b>λ × B2 + (1 − λ) × E7. 최신 AI(최초 발표 CPI 적용)는 λ = 0.25, 이전 버전은 0.5이며, 실제 값은 오른쪽 ‘분석 방식’의 서버 설명을 따릅니다.</b>
            </dd>
          </dl>
          <p>점수는 코사인 유사도(−1~1)이며 확률이나 백분율이 아닙니다.</p>
        </article>
        <article>
          <h3>현재 · 과거 지표 비교</h3>
          <table className="portal-table">
            <caption>분석 화면의 지표 비교에 쓰는 시장 지표 8개</caption>
            <tbody>
              {FEATURES.map(([name, meaning]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            표준화 차이 = |현재 − 과거| ÷ 기준일까지 쌓인 해당 지표의 표준편차(σ). {SIMILAR_SD}σ 미만 비슷,{" "}
            {SIMILAR_SD}~{DIFFERENT_SD}σ 중간, {DIFFERENT_SD}σ 초과 다름이며, 기록이 부족하면 판단하지 않습니다.
          </p>
        </article>
      </div>
    </section>
  );
}
