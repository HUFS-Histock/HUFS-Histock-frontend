import { analysisExample as ex } from "../shared/analysisExample";
import { CaseTable } from "../shared/CaseTable";

/** 하이브리드 절(4절) 안의 예시: 유사도가 높아도 이후 결과는 달랐다(실제 응답을 옮긴 지난 날짜 예시). */
export default function SimilarityExample() {
  return (
    <section className="method-example" aria-labelledby="method-similarity">
      <div className="portal-section-head">
        <h3 id="method-similarity">유사도와 이후의 결과는 다릅니다</h3>
        <small>
          <span className="guide-badge real">{ex.kind}</span> {ex.label} · {ex.source}
        </small>
      </div>
      <p className="portal-lead">
        닮은 차트도 결과는 달랐습니다. 유사도는 흐름이 닮은 정도이며, 같은 분석 안에서 사례를 비교하는 데 참고합니다. 수익률과 최대낙폭을 함께 확인하세요.
      </p>
      <CaseTable caption={`유사도와 이후 20거래일 결과 · ${ex.label}(예시) · 표시 5개 / 위험 통계 ${ex.neighbors}개`} />
      <p className="footnote">{ex.note}</p>
    </section>
  );
}
