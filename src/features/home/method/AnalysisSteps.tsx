const analysisSteps = [
  { title: "현재 구간 선택", description: "분석 기준일까지 20거래일의 시장 특징을 만들고, 그날의 VIX와 최근 20거래일 실현 변동성을 함께 보여 줍니다." },
  { title: "유사한 과거 탐색", description: "통계 요약(B2)과 CNN 패턴(E7)의 코사인 유사도를 섞어 닮은 과거 구간을 찾습니다. 사례끼리는 20거래일 이상 떨어지게 고릅니다." },
  { title: "유사 사례 비교", description: "상위 5개 사례마다 최종·B2·E7 점수와 시장 지표 8개의 현재·과거 값, 표준화 차이를 보여 줍니다." },
  { title: "수익률·리스크 해석", description: "이후 20거래일 변동성은 HAR-X로, 급락 확률은 HAR-X와 유사 사례 10개의 급락 비율을 결합해 추정합니다." },
];

export default function AnalysisSteps() {
  return (
    <section className="portal-section" aria-labelledby="method-steps">
      <div className="portal-section-head">
        <h2 id="method-steps">하나의 차트가 분석이 되기까지</h2>
      </div>
      <ol className="portal-flow">
        {analysisSteps.map(({ title, description }, index) => (
          <li key={title}>
            <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <h3>{title}</h3>
            <p>{description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
