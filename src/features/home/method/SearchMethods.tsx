import { DIFFERENT_SD, SIMILAR_SD } from "../../analysis/evidence";
import { MethodSection } from "./MethodSection";

/** 세 검색 방식(AI src/search/baseline.py summary · src/models/encoders.py · engine.py hybrid). */
const METHODS: [string, string, string][] = [
  ["통계 요약 (B2)", "12개 특징의 20일 평균·표준편차·마지막 값을 비교합니다. 학습이 필요 없습니다.", "수치가 비슷한 시기"],
  ["CNN 패턴 (E7)", "딥러닝 CNN이 16개 특징 20일의 모양을 64개 숫자(임베딩)로 요약해 비교합니다.", "흐름의 모양이 닮은 시기"],
  ["하이브리드 (기본)", "두 유사도를 B2 25% + CNN 75%로 합칩니다.", "수치와 모양을 함께 반영"],
];

/** AI search/explain.py FEATURES와 같은 순서·이름. 분석 화면의 지표 비교 표에 이 8개가 나온다. */
const COMPARE = ["VIX", "20일 변동성", "20일 수익률", "1년 고점 대비", "VIX 기간구조", "2년 금리", "장단기 금리차", "물가상승률"];

/** 2절 유사 시장 분석: B2·CNN·하이브리드의 원리와 차이, 후보 규칙. CNN 구조는 3절. */
export default function SearchMethods() {
  return (
    <MethodSection
      n={2}
      title="유사 시장 분석 — B2 · CNN · 하이브리드"
      lead="같은 종목의 과거 20거래일 구간 가운데 지금과 닮은 구간을 찾습니다. 세 방식은 ‘무엇이 닮았는지’를 재는 기준이 다릅니다."
    >
      <div className="table-scroll">
        <table className="portal-table wrap-table" data-testid="method-compare">
          <caption>세 가지 분석 방식</caption>
          <thead>
            <tr>
              <th scope="col">방식</th>
              <th scope="col">원리</th>
              <th scope="col">찾는 것</th>
            </tr>
          </thead>
          <tbody>
            {METHODS.map(([name, how, finds]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{how}</td>
                <td>{finds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="method-formula" aria-label="하이브리드 유사도 식">
        유사도 = 0.25 × cos(B2) + 0.75 × 평균 cos(CNN seed 0·1·2)
      </p>
      <ul className="method-bullets">
        <li>
          <b>CNN은 미래 주가나 수익률을 출력하지 않습니다.</b> 20거래일의 흐름을 숫자로 요약하는 모델이고, 그 숫자끼리의 코사인 유사도로
          과거를 찾습니다.
        </li>
        <li>후보는 이후 20거래일 결과가 기준일 전에 끝난 과거만이며, 사례끼리 20거래일 이상 떨어집니다. 화면에 5개, 위험 통계에 최대 10개를 씁니다.</li>
        <li>유사도(−1~1)는 닮은 정도이며 확률이 아닙니다. 닮은 사례도 이후 결과는 서로 다를 수 있습니다.</li>
        <li>
          분석 화면의 ‘검색 근거’는 {COMPARE.join("·")} 8개 지표의 차이를 기준일까지의 표준편차로 나눠, {SIMILAR_SD}σ 미만은 비슷,{" "}
          {DIFFERENT_SD}σ 초과는 다름으로 보여 줍니다.
        </li>
      </ul>
    </MethodSection>
  );
}
