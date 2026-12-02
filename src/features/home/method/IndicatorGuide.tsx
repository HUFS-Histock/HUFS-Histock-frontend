const indicators = [
  {
    title: "변동성 추정",
    value: "14.5%",
    basis: "연율화 · 이후 20거래일 · HAR-X",
    description: "향후 가격 움직임의 크기를 살펴보는 지표입니다. 상승과 하락 모두 변동성에 포함됩니다.",
  },
  {
    title: "급락 추정 확률",
    value: "24.5%",
    basis: "최대낙폭 5% 이상 기준",
    description: "이후 20거래일에 최대낙폭이 5% 이상일 추정 확률입니다. 확률 보정에는 한계가 있습니다.",
  },
];

export default function IndicatorGuide() {
  return (
    <section className="mx-auto w-[90%] max-w-348 py-9 sm:py-12">
      <h2 className="text-2xl leading-snug font-bold tracking-tight sm:text-[1.875rem]">AI 보조지표, 이렇게 읽어보세요</h2>
      <p className="mt-2 leading-relaxed text-muted">변동성과 급락 위험, 수익률 분포를 함께 살펴봅니다.</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-3 lg:gap-5">
        {indicators.map(({ title, value, basis, description }) => (
          <article key={title} className="rounded-xl bg-panel p-5 sm:p-6">
            <h3 className="text-lg font-bold">{title}</h3>
            <p className="mt-2 text-4xl font-extrabold tabular-nums">{value}</p>
            <p className="mt-1.5 text-xs text-muted">{basis}</p>
            <p className="mt-5 text-sm leading-relaxed text-copy">{description}</p>
          </article>
        ))}
        <article className="rounded-xl bg-mint p-5 sm:p-6">
          <h3 className="text-lg font-bold">유사 사례 수익률 범위</h3>
          <dl className="mt-4 grid grid-cols-3 gap-x-2 tabular-nums">
            <div className="flex flex-col-reverse gap-1">
              <dt className="text-xs text-muted">10백분위</dt>
              <dd className="text-xl font-extrabold text-down">−4.7%</dd>
            </div>
            <div className="flex flex-col-reverse gap-1 text-center">
              <dt className="text-xs text-muted">중앙값</dt>
              <dd className="text-xl font-extrabold">+1.7%</dd>
            </div>
            <div className="flex flex-col-reverse gap-1 text-right">
              <dt className="text-xs text-muted">90백분위</dt>
              <dd className="text-xl font-extrabold text-up">+5.0%</dd>
            </div>
          </dl>
          <p className="mt-5 text-sm leading-relaxed text-copy">가장 유사한 사례 10개의 이후 20거래일 수익률 분포입니다. 과거에 관찰된 수익률을 요약합니다.</p>
        </article>
      </div>
      <p className="mt-4 text-xs text-muted">위 수치는 예시이며, 실제 분석 기준일과 종목에 따라 달라집니다.</p>
    </section>
  );
}
