import { DIFFERENT_SD, SIMILAR_SD } from "../../analysis/evidence";
import { MethodSection } from "./MethodSection";
import SimilarityExample from "./SimilarityExample";

/** AI search/explain.py FEATURES와 같은 순서·이름. 분석 화면의 지표 비교 표에 이 8개가 나온다. */
const FEATURES: [string, string][] = [
  ["VIX", "미국 S&P 500 옵션으로 본 공포지수(모든 종목 공통)"],
  ["최근 20일 변동성", "그 종목 일간 수익률의 연율화 변동성"],
  ["최근 20일 수익률", "그 종목 20거래일 누적 수익률"],
  ["1년 고점 대비", "최근 1년 최고가 대비 하락 폭"],
  ["VIX 기간구조", "VIX ÷ VIX3M(1 이상이면 단기 불안이 큼)"],
  ["2년 금리", "미국 국채 2년 금리"],
  ["장단기 금리차", "10년 금리 − 2년 금리"],
  ["물가상승률", "CPI 전년 대비(발표 당시 최초 공개값)"],
];

/** 19-4 하이브리드 유사도: 결합 방식, λ 선정 배경, 검색 규칙, 현재·과거 지표 비교의 판단 기준. */
export default function MethodRules() {
  return (
    <MethodSection
      n={4}
      title="하이브리드 유사도와 검색 규칙"
      lead="기본 방식 ‘하이브리드’는 B2 유사도와 CNN 유사도를 가중 평균합니다. 서비스 기본값 λ = 0.25는 B2 25% + CNN 75%입니다."
    >
      <p className="method-formula" aria-label="하이브리드 유사도 식">
        유사도 = λ × 유사도<sub>B2</sub> + (1 − λ) × 평균(유사도<sub>CNN seed 0·1·2</sub>) · λ = 0.25 (서비스 기본)
      </p>
      <div className="portal-rules">
        <article>
          <h3>유사도 계산</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>통계 요약 (B2)</span>
              <b>20거래일 동안 시장 특징 12개의 평균 · 표준편차 · 마지막 값을 비교합니다(2절).</b>
            </dd>
            <dd>
              <span>CNN 패턴 (E7)</span>
              <b>장기 수준 특징을 포함한 16개 입력을 CNN으로 요약해 비교합니다. 2021년까지 학습한 모델 3개(seed)의 유사도 평균입니다(3절).</b>
            </dd>
            <dd>
              <span>하이브리드 (기본)</span>
              <b>λ × B2 + (1 − λ) × E7. 실제 적용 값은 오른쪽 ‘분석 방식’의 서버 설명을 따릅니다.</b>
            </dd>
          </dl>
          <p>점수는 코사인 유사도(−1~1)이며 확률이나 백분율이 아닙니다.</p>
        </article>
        <article>
          <h3>왜 섞는가 · λ = 0.25를 고른 배경</h3>
          <ul className="method-bullets">
            <li>
              CNN은 20일의 모양과 장기 수준을, B2는 지표 수준의 요약을 봅니다. 두 점수를 섞으면 한쪽 신호가 흔들릴 때 다른 쪽이 받쳐 줍니다.
            </li>
            <li>
              λ는 테스트 구간(2022년~)을 쓰지 않고, 2014~2021년을 해마다 전년도 말까지 학습한 모델로 평가하는 롤링 검증에서 변동성 오차가
              가장 낮은 값으로 골랐습니다. 최초 발표 CPI로 바꾼 뒤 λ = 0.25가 1위였습니다(수정 CPI 때는 0.5였고, 두 값의 차이는 작습니다).
            </li>
            <li>
              Phase 14에서 QQQ로 λ {"{0, 0.25, 0.5, 0.75, 1}"}을 검증 구간에서만 다시 확인했고, 종목별 λ로 바꿀 조건을 충족하지 않아 공통 λ
              = 0.25를 유지했습니다.
            </li>
            <li>
              Phase 14 독립 평가(2022년~)에서 하이브리드의 평균 오차는 SPY·QQQ 모두 B2보다 낮았지만 그 차이는 통계적으로 입증되지 않았고,
              QQQ의 VIX 15 미만 구간에서는 B2가 더 정확했습니다(8절). 모든 시장 상황에서 B2보다 낫다고 볼 수 없습니다.
            </li>
          </ul>
        </article>
        <article>
          <h3>검색 규칙</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>검색 범위</span>
              <b>같은 종목의 과거 구간만 찾습니다. SPY는 SPY의 과거, QQQ는 QQQ의 과거이며 종목을 섞지 않습니다.</b>
            </dd>
            <dd>
              <span>후보 조건</span>
              <b>이후 20거래일 결과가 기준일 전에 끝난 날만 후보입니다(기준일 위치 i, 후보 j ≤ i − 20).</b>
            </dd>
            <dd>
              <span>사례 간격 · 수</span>
              <b>고른 사례끼리 20거래일 이상 떨어지게 하며, 화면에 상위 5개, 위험 통계에 최대 10개를 씁니다.</b>
            </dd>
            <dd>
              <span>계산</span>
              <b>질의마다 정규화한 임베딩의 내적으로 유사도 한 줄을 NumPy로 정확히 계산합니다(근사 검색 없음).</b>
            </dd>
          </dl>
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
      <SimilarityExample />
    </MethodSection>
  );
}
