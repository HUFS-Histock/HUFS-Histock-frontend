const similarCases = [
  { date: "2018.10.15", similarity: "0.721", returnRate: "−0.7%", maxDrawdown: "−5.9%" },
  { date: "2018.08.15", similarity: "0.700", returnRate: "+3.2%", maxDrawdown: "−1.3%" },
  { date: "2018.06.27", similarity: "0.688", returnRate: "+5.2%", maxDrawdown: "−0.7%" },
  { date: "2022.09.02", similarity: "0.684", returnRate: "−6.2%", maxDrawdown: "−12.7%" },
  { date: "2026.07.29", similarity: "0.673", returnRate: "+5.0%", maxDrawdown: "−2.0%" },
];

export default function SimilarityExample() {
  return (
    <section className="bg-panel">
      <div className="mx-auto w-[90%] max-w-348 py-9 sm:py-12">
        <h2 className="text-2xl leading-snug font-bold tracking-tight sm:text-[1.875rem]">유사도와 이후의 결과는 다릅니다</h2>
        <p className="mt-2 leading-relaxed text-muted">닮은 차트도 결과는 달랐습니다. 수익률과 최대낙폭을 나란히 비교해 보세요.</p>
        <div className="mt-6 grid items-start gap-4 lg:grid-cols-[1fr_2.05fr] lg:gap-6">
          <div className="rounded-xl bg-mint p-5 sm:p-6">
            <p className="text-sm text-copy">유사도 점수 예시</p>
            <p className="mt-2 text-4xl font-extrabold tabular-nums text-accent">{similarCases[0].similarity}</p>
            <p className="mt-3 text-xl leading-snug font-bold">유사도는 차트가 닮은 정도를 나타냅니다.</p>
            <p className="mt-4 text-sm leading-relaxed text-copy">같은 분석 안에서 사례를 비교하는 데 참고하고, 이후의 결과도 함께 확인하세요.</p>
          </div>
          <figure className="min-w-0">
            <div className="rounded-xl bg-white px-2 py-2 sm:px-4">
              <table className="w-full border-separate border-spacing-y-1 text-left text-sm tabular-nums">
                <thead className="text-xs text-muted">
                  <tr>
                    <th className="px-2 pt-1 pb-2 font-medium" scope="col">기준일</th>
                    <th className="px-2 pt-1 pb-2 font-medium text-center" scope="col">유사도</th>
                    <th className="px-2 pt-1 pb-2 font-medium text-center" scope="col">이후 20거래일 수익률</th>
                    <th className="px-2 pt-1 pb-2 font-medium text-center" scope="col">최대낙폭</th>
                  </tr>
                </thead>
                <tbody>
                  {similarCases.map(({ date, similarity, returnRate, maxDrawdown }, index) => {
                    const highlighted = index === 0;
                    const cellBorder = index > 0 && index < similarCases.length - 1 ? "border-b border-line " : "";
                    const returnColor = returnRate.startsWith("−") ? "text-down" : "text-up";

                    return (
                      <tr key={date} className={highlighted ? "bg-mint" : "bg-white"}>
                        <th className={`${cellBorder}rounded-l-md px-2 py-2.5 text-left ${highlighted ? "font-bold" : "font-medium"}`} scope="row">
                          {date}
                        </th>
                        <td className={`${cellBorder}px-2 py-2.5 text-center font-semibold`}>{similarity}</td>
                        <td className={`${cellBorder}px-2 py-2.5 text-center font-semibold ${returnColor}`}>{returnRate}</td>
                        <td className={`${cellBorder}rounded-r-md px-2 py-2.5 text-center text-down`}>{maxDrawdown}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <figcaption className="mt-3 text-xs text-muted">SPY · 2026.11.02 기준 예시 스냅샷 · 표시 5개 / 위험 통계 10개</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
