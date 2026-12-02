const analysisSteps = [
  { title: "현재 구간 선택", description: "분석 기준일까지 20거래일의 가격 흐름을 살펴봅니다." },
  { title: "유사한 과거 탐색", description: "같은 길이의 과거 구간 중 닮은 흐름을 찾아 비교합니다." },
  { title: "유사 사례 비교", description: "유사도가 높은 5개 사례를 살펴보고 현재와 과거의 차이를 확인합니다." },
  { title: "수익률·리스크 해석", description: "이후 20거래일의 수익률을 변동성과 낙폭과 함께 살펴봅니다." },
];

export default function AnalysisSteps() {
  return (
    <section className="mx-auto w-[90%] max-w-348 py-9 sm:py-12">
      <h2 className="text-2xl leading-snug font-bold tracking-tight sm:text-[1.875rem]">하나의 차트가, 분석이 되기까지</h2>
      <p className="mt-2 leading-relaxed text-muted">현재 구간을 정하고, 닮은 과거를 찾은 뒤, 이후의 결과를 함께 확인합니다.</p>
      <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {analysisSteps.map(({ title, description }, index) => (
          <li key={title} className={`rounded-xl ${index === 0 ? "bg-mint" : "bg-panel"} p-5 sm:p-6`}>
            <p aria-hidden="true" className="text-xs font-bold text-accent">{String(index + 1).padStart(2, "0")}</p>
            <h3 className="mt-2 text-lg font-bold">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-copy">{description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
