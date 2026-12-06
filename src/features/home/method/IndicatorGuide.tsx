import { percent, tone } from "../../../lib/format";
import { analysisExample as ex } from "../shared/analysisExample";

/** 위험 추정 절(6절) 안의 예시 카드: 실제 응답을 옮긴 지난 날짜(SPY) 값. 현재 분석이 아니다. */
export default function IndicatorGuide() {
  const q = ex.returnQuantiles;
  return (
    <section className="method-example" aria-labelledby="method-indicators">
      <div className="portal-section-head">
        <h3 id="method-indicators">AI 보조지표, 이렇게 읽어보세요</h3>
        <small>
          <span className="guide-badge real">{ex.kind}</span> {ex.label} · {ex.source}
        </small>
      </div>
      <div className="portal-indicators">
        <article>
          <h4>변동성 추정</h4>
          <strong>{percent(ex.volatility)}</strong>
          <p className="portal-basis">연율화 · 이후 20거래일 · HAR-X</p>
          <p>향후 가격 움직임의 크기를 추정합니다. 예상 수익률이 아닙니다. HAR-X는 기준일까지 결과가 확정된 날로만 다시 맞추며, 그런 날이 252거래일 미만인 초기 날짜에는 유사 사례 기반 변동성만 표시합니다.</p>
          <p className="portal-basis">유사 사례 기반 {percent(ex.volatilityCases)}</p>
        </article>
        <article>
          <h4>급락 추정 확률</h4>
          <strong>{percent(ex.crashProbability)}</strong>
          <p className="portal-basis">최대낙폭 5% 이상 · 과거 평균 {percent(ex.crashBaseRate)}</p>
          <p>이후 20거래일에 최대낙폭이 5% 이상일 확률의 추정입니다. HAR-X 로지스틱 추정과 유사 사례 10개의 급락 비율(과거 평균 쪽으로 보정)을 결합하며, HAR-X를 계산할 수 없으면 사례 기반 추정치만 씁니다.</p>
          <p className="portal-basis">결합 방식 {ex.crashModel}</p>
        </article>
        <article>
          <h4>유사 사례 수익률 범위</h4>
          <dl className="portal-quantiles">
            <div>
              <dt>10백분위</dt>
              <dd className={tone(q.p10)}>{percent(q.p10, true)}</dd>
            </div>
            <div>
              <dt>중앙값</dt>
              <dd className={tone(q.p50)}>{percent(q.p50, true)}</dd>
            </div>
            <div>
              <dt>90백분위</dt>
              <dd className={tone(q.p90)}>{percent(q.p90, true)}</dd>
            </div>
          </dl>
          <p>가장 유사한 사례 최대 {ex.neighbors}개의 이후 20거래일 수익률 분포입니다. 과거에 관찰된 수익률을 요약하며 미래를 보장하지 않습니다.</p>
        </article>
      </div>
      <p className="footnote">{ex.note} QQQ 화면에서는 같은 카드가 QQQ 자신의 데이터와 HAR-X(VXN)로 계산됩니다.</p>
    </section>
  );
}
