const analysisSteps = [
  {
    title: "종목·기준일 선택",
    description: "SPY 또는 QQQ와 기준일을 고르면, 그 종목의 기준일까지 20거래일 시장 특징(16개)을 만듭니다.",
  },
  {
    title: "같은 종목의 과거 탐색",
    description:
      "공통 CNN 임베딩과 통계 요약(B2)의 코사인 유사도로 같은 종목의 닮은 과거 구간을 찾습니다. 이후 20거래일 결과가 기준일 전에 끝난 구간만, 서로 20거래일 이상 떨어지게 고릅니다.",
  },
  {
    title: "유사 사례 비교",
    description: "상위 5개 사례의 점수 구성, 시장 지표 8개의 현재·과거 값, 기준일 이후 20거래일의 실제 흐름을 보여 줍니다.",
  },
  {
    title: "수익률·리스크 해석",
    description: "이후 20거래일 변동성은 종목별 HAR-X로, 급락 확률은 HAR-X와 유사 사례 10개의 급락 비율을 결합해 추정합니다.",
  },
];

/** 분석 방법 맨 위의 한눈 요약(자세한 내용은 아래 1~9절). */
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
