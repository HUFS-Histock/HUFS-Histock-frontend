import { MethodSection } from "./MethodSection";

/** 19-9 신뢰성과 타당성: 미래 정보 차단, 데이터 갱신 검증(AI src/data/update.py·ticker_update.py), 해석의 한계. */
export default function Validity() {
  return (
    <MethodSection
      n={9}
      title="신뢰성과 타당성"
      lead="결과가 그럴듯해 보이는 것보다, 기준일에 실제로 알 수 있었던 정보만 썼는지와 데이터가 검증됐는지를 먼저 지킵니다."
    >
      <div className="portal-rules">
        <article>
          <h3>미래 정보 차단</h3>
          <ul className="portal-checks portal-checks-small">
            <li>입력은 그날 장 마감 때 알 수 있었던 값만 씁니다(CPI는 최초 발표값을 발표일부터).</li>
            <li>과거 사례는 이후 20거래일 결과가 기준일 전에 끝난 날만 후보로 씁니다.</li>
            <li>급락 기준률과 HAR-X 계수는 기준일까지 결과가 확정된 날로만 계산합니다.</li>
            <li>설정(λ·HAR-X 입력)은 2021년까지 구간에서 고르고, 2022년 이후 구간은 평가에만 썼습니다.</li>
          </ul>
          <p>
            CNN은 2021년까지 학습한 고정 모델이므로, 그 이전 날짜의 결과는 당시 학습된 모델의 실시간 예측이나 누수 없는 백테스트가 아닙니다.
          </p>
        </article>
        <article>
          <h3>데이터 신뢰성 · 종목별 갱신</h3>
          <ul className="portal-checks portal-checks-small">
            <li>새 데이터는 별도 공간에 모은 뒤 최신성, CPI 출처, 특징 이름·순서·모양, 결측·무한값·범위, 미래 값, 날짜 역행을 검사합니다.</li>
            <li>통과하면 한 번에 교체하고 직전 데이터를 백업합니다. 실패하면 갱신을 보류하고 마지막 정상 데이터로 분석합니다.</li>
            <li>종목마다 따로 관리해 QQQ 갱신이 실패해도 SPY는 영향을 받지 않습니다. 공통 지표가 오래되면 그 지표를 쓰는 종목이 모두 보류됩니다.</li>
            <li>보류·지연이 있으면 분석 화면에 ‘최신 데이터 갱신 보류’, ‘데이터 갱신 지연’ 같은 안내와 지표별 실제 관측일을 표시합니다.</li>
          </ul>
        </article>
        <article>
          <h3>결과를 해석할 때</h3>
          <ul className="method-bullets">
            <li>유사도 점수는 흐름이 닮은 정도이며 상승 확률이 아닙니다. 과거 사례의 이후 결과는 실제 기록일 뿐 미래의 예측이 아닙니다.</li>
            <li>변동성·급락 확률은 통계 추정값이며 보정에 한계가 있습니다. 투자 조언이 아닙니다.</li>
            <li>하이브리드가 모든 시장 상황에서 B2보다 낫다는 근거는 없습니다(8절).</li>
          </ul>
        </article>
        <article>
          <h3>지원 범위</h3>
          <ul className="method-bullets">
            <li>지원 종목은 SPY와 QQQ입니다. 분석 구간은 20거래일이며, 차트의 20 · 60 · 120거래일은 화면 표시 범위입니다.</li>
            <li>개별 주식과 미국 외 시장은 검증하지 않아 지원하지 않습니다.</li>
            <li>
              시세 제공이 꺼진 환경에서는 차트를 AI 누적 수익률(시작값 100)로 그립니다. 시세는 실시간이 아니며 브라우저가 외부 시세 업체를 직접
              호출하지 않습니다.
            </li>
          </ul>
        </article>
      </div>
    </MethodSection>
  );
}
