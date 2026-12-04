import { analysisExample as ex } from "../shared/analysisExample";
import { CaseTable } from "../shared/CaseTable";

export default function SimilarityExample() {
  return (
    <section className="portal-section" aria-labelledby="method-similarity">
      <div className="portal-section-head">
        <h2 id="method-similarity">유사도와 이후의 결과는 다릅니다</h2>
        <small>예시 · {ex.label} · {ex.source}</small>
      </div>
      <p className="portal-lead">
        닮은 차트도 결과는 달랐습니다. 유사도는 흐름이 닮은 정도이며, 같은 분석 안에서 사례를 비교하는 데 참고합니다. 수익률과 최대낙폭을 함께 확인하세요.
      </p>
      <CaseTable caption={`유사도와 이후 20거래일 결과 · ${ex.label}(예시) · 표시 5개 / 위험 통계 ${ex.neighbors}개`} />
    </section>
  );
}
