import { DIFFERENT_SD, SIMILAR_SD } from "../../analysis/evidence";
import { MethodSection } from "./MethodSection";

/** 세 검색 방식(AI src/search/baseline.py summary · src/models/encoders.py · engine.py hybrid). */
const METHODS: [string, string, string, string][] = [
  ["통계 요약 (B2)", "12개 특징의 20일 평균·표준편차·마지막 값(36차원)", "없음", "‘통계 요약’"],
  ["CNN 패턴 (E7)", "16개 특징 20일의 모양을 64차원 임베딩으로 요약, seed 3개 평균", "SPY 2008~2021, 고정", "‘CNN 패턴’"],
  ["하이브리드", "B2 25% + CNN 75%", "—", "기본"],
];

/**
 * AI src/models/encoders.py CNNEncoder(n_features=16, hidden=64, emb_dim=64, dilations=(1,2,4,8)) 그대로.
 * 블록 = x + Conv(GELU(Conv(GELU(x)))), Conv1d 커널 3·padding=dilation. 파라미터 seed당 104,064개.
 */
const LAYERS: [string, string][] = [
  ["입력", "20거래일 × 16개 특징"],
  ["입력 투영", "Linear 16 → 64 (날마다)"],
  ["잔차 팽창 합성곱 × 4", "Conv1d 커널 3 · 팽창 1·2·4·8 · GELU"],
  ["시간축 최댓값 풀링", "20일 → 1"],
  ["출력", "Linear 64 → 64 · 64차원 임베딩"],
];

/** AI search/explain.py FEATURES와 같은 순서·이름. 분석 화면의 지표 비교 표에 이 8개가 나온다. */
const COMPARE = ["VIX(미국 공통)", "20일 변동성", "20일 수익률", "1년 고점 대비", "VIX 기간구조", "2년 금리", "장단기 금리차", "물가상승률"];

/** 2절 유사 시장 검색(이전 2절 B2 · 3절 E7 CNN · 4절 하이브리드). 세부 구조·학습·λ 배경은 접어 둔다. */
export default function SearchMethods() {
  return (
    <MethodSection
      n={2}
      title="유사 시장 검색 — B2 · CNN · 하이브리드"
      lead="같은 종목의 과거 20거래일 구간 중 지금과 닮은 구간을 찾습니다. 세 방식은 ‘무엇이 닮았는지’를 재는 방법이 다릅니다."
    >
      <div className="table-scroll">
        <table className="portal-table wrap-table" data-testid="method-compare">
          <caption>세 가지 검색 방식</caption>
          <thead>
            <tr>
              <th scope="col">방식</th>
              <th scope="col">비교하는 것</th>
              <th scope="col">학습</th>
              <th scope="col">화면</th>
            </tr>
          </thead>
          <tbody>
            {METHODS.map(([name, what, train, ui]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{what}</td>
                <td>{train}</td>
                <td>{ui}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="method-formula" aria-label="하이브리드 유사도 식">
        유사도 = λ × cos(B2) + (1 − λ) × 평균 cos(CNN seed 0·1·2) · λ = 0.25 (서비스 기본)
      </p>
      <ul className="method-bullets">
        <li>
          <b>CNN은 미래 주가나 수익률을 출력하지 않습니다.</b> 20거래일 창을 64개의 숫자(임베딩)로 바꾸는 표현 모델이고, 그 숫자끼리의 코사인
          유사도로 과거를 찾습니다.
        </li>
        <li>
          후보는 같은 종목의 과거 중 이후 20거래일 결과가 기준일 전에 끝난 날(j ≤ i − 20)이고, 사례끼리 20거래일 이상 떨어집니다. 화면에 5개, 위험
          통계에 최대 10개를 씁니다.
        </li>
        <li>유사도(−1~1)는 흐름이 닮은 정도이며 확률이 아닙니다. 닮은 사례도 이후 결과는 서로 다를 수 있습니다.</li>
      </ul>
      <details className="research-details" data-testid="search-details">
        <summary>
          CNN 구조와 설정 자세히 <small>레이어 · 학습 · λ 선택 · 지표 비교</small>
        </summary>
        <div className="research-body">
          <h3>E7 CNN 구조 · seed당 파라미터 104,064개</h3>
          <ol className="cnn-arch" data-testid="cnn-architecture" aria-label="E7 CNN 구조: 입력에서 임베딩까지">
            {LAYERS.map(([name, detail]) => (
              <li key={name}>
                <b>{name}</b>
                <span>{detail}</span>
              </li>
            ))}
          </ol>
          <h3>학습</h3>
          <ul className="method-bullets">
            <li>
              대조 학습(NT-Xent, 온도 0.1): 같은 창의 변형과 ±3거래일 옆 창은 가깝게, 다른 시기의 창은 멀게 배웁니다. 20거래일 안쪽 창은 ‘다른
              것’으로 보지 않습니다.
            </li>
            <li>보조 목표로 이후 20거래일 로그 변동성과 급락 여부를 함께 맞히게 했고, 검색에는 임베딩만 씁니다.</li>
            <li>
              SPY 2008~2018로 학습하고 2019~2021로 설정을 고른 뒤, 2021년 말까지 다시 학습했습니다(25 epoch). 가중치는 고정이며 종목별
              재학습·미세조정은 하지 않습니다.
            </li>
          </ul>
          <h3>λ = 0.25를 고른 방법</h3>
          <ul className="method-bullets">
            <li>
              2022년 이후 구간을 쓰지 않고, 2014~2021년을 해마다 전년도 말까지 학습한 모델로 평가한 롤링 검증에서 변동성 오차가 가장 낮은 값입니다
              (최초 발표 CPI 기준).
            </li>
            <li>QQQ에서도 검증 구간에서만 다시 확인했고, 종목별 λ로 바꿀 조건을 충족하지 않아 공통 값을 유지했습니다.</li>
          </ul>
          <h3>현재·과거 지표 비교 (분석 화면 ‘검색 근거’)</h3>
          <p className="research-note">
            {COMPARE.join(" · ")}. 표준화 차이 = |현재 − 과거| ÷ 기준일까지 그 지표의 표준편차. {SIMILAR_SD}σ 미만 비슷, {DIFFERENT_SD}σ 초과
            다름입니다.
          </p>
        </div>
      </details>
    </MethodSection>
  );
}
