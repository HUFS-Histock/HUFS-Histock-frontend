import { MethodSection } from "./MethodSection";

/** 19-2 B2 통계 요약(AI src/search/baseline.py embed(..., "summary")). */
export default function BaselineB2() {
  return (
    <MethodSection
      n={2}
      title="B2 통계 요약 — 딥러닝 없는 기준선"
      lead="학습 없이 20거래일을 요약 통계로 바꿔 비교합니다. 딥러닝이 정말 도움이 되는지 확인하는 기준선이자, 하이브리드 유사도의 한 축입니다."
    >
      <div className="portal-rules">
        <article>
          <h3>계산 방식</h3>
          <ol className="method-steps-list">
            <li>기본 특징 12개 × 20거래일 창을 준비합니다.</li>
            <li>특징마다 평균 · 표준편차 · 마지막 날 값을 구해 36차원 벡터를 만듭니다.</li>
            <li>벡터 길이를 1로 맞춘 뒤(L2 정규화) 현재와 과거의 코사인 유사도를 계산합니다.</li>
          </ol>
          <p className="method-formula" aria-label="B2 유사도 식">
            b = [평균 12개, 표준편차 12개, 마지막 값 12개]
            <br />
            유사도<sub>B2</sub> = cos(b<sub>현재</sub>, b<sub>과거</sub>) · −1~1
          </p>
        </article>
        <article>
          <h3>역할과 장단점</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>역할</span>
              <b>
                분석 방식 ‘통계 요약’은 B2만 쓰고, 기본 방식 ‘하이브리드’는 서비스 기본 설정(λ=0.25)에서 B2를 25% 반영합니다. 학습한 가중치가
                없습니다.
              </b>
            </dd>
            <dd>
              <span>장점</span>
              <b>
                재현과 해석이 쉽고, 어떤 지표가 비슷한지 바로 설명할 수 있습니다. Phase 14의 QQQ 평가에서 VIX 15 미만 저변동성 구간에서는
                CNN·하이브리드보다 변동성 오차가 낮았습니다.
              </b>
            </dd>
            <dd>
              <span>한계</span>
              <b>20일 안의 순서와 모양(언제 떨어지고 회복했는지)은 평균·표준편차·마지막 값으로 요약되며 사라지고, 장기 수준 특징을 쓰지 않습니다.</b>
            </dd>
          </dl>
        </article>
      </div>
    </MethodSection>
  );
}
