type ServiceClosingProps = {
  title?: string;
  description?: string;
  footnote?: string;
};

export default function ServiceClosing({
  title = "같은 차트도, 과거를 알면 다르게 보입니다.",
  description = "지금 히스톡에서 SPY와 닮았던 과거 시장을 살펴보세요.",
  footnote = "과거의 통계는 투자 판단을 돕는 참고 자료이며, 미래 수익을 보장하지 않습니다.",
}: ServiceClosingProps) {
  return (
    <section className="mx-auto w-[90%] max-w-348 mb-8 rounded-xl bg-ink p-6 text-white sm:mb-10 sm:p-10 lg:p-12">
      <div className="grid items-center gap-6 md:grid-cols-[1fr_auto] md:gap-x-12">
        <div>
          <h2 className="text-2xl leading-snug font-bold tracking-tight sm:text-[1.875rem]">{title}</h2>
          <p className="mt-3 leading-relaxed text-mint-strong">{description}</p>
        </div>
      </div>
      <p className="mt-7 text-xs leading-relaxed text-mint-strong sm:mt-10">{footnote}</p>
    </section>
  );
}
