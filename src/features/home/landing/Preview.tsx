import { percent } from "../../../lib/format";
import { analysisExample } from "../shared/analysisExample";

const { cumulativeReturns, cases } = analysisExample;
const bestCase = cases[0];
const totalReturn = cumulativeReturns[cumulativeReturns.length - 1];
const indexTicks = [100, 99, 98, 97, 96];
const indexY = (value: number) => 6 + (100 - value) * 24;
const chartPoints = cumulativeReturns
  .map((value, index) => {
    const x = 4 + (index / (cumulativeReturns.length - 1)) * 292;
    return `${x},${indexY(100 * (1 + value))}`;
  })
  .join(" ");

export default function Preview() {
  return (
    <figure className="min-w-0">
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_18px_40px_-18px_rgba(21,57,43,.24)]">
        <div className="bg-[#e8f0eb] px-3 py-2.5 text-center text-xs text-copy">
          HISTOCK / 미국 ETF / SPY
        </div>
        <div className="p-3 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div>
              <p className="flex flex-wrap items-baseline gap-x-3">
                <strong className="text-xl font-extrabold text-[#171b21] sm:text-2xl">SPY</strong>
                <span className="text-xs text-muted">SPDR S&amp;P 500</span>
              </p>
              <p className="mt-1 text-xs text-muted">분석 기준일까지 20거래일 · 시작값 100</p>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-lg font-extrabold text-down sm:text-2xl">{percent(totalReturn)}</p>
              <p className="mt-1 text-xs text-muted">구간 누적 수익률</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 text-xs text-muted">
            <svg
              viewBox="0 0 300 108"
              preserveAspectRatio="none"
              className="h-32 w-full text-accent sm:h-44"
              role="img"
              aria-label={`SPY의 20거래일 누적 수익률 예시. 시작값 100 기준, 구간 수익률 ${percent(totalReturn)}.`}
            >
              {indexTicks.map(tick => (
                <line key={tick} x1="0" x2="300" y1={indexY(tick)} y2={indexY(tick)} stroke="#e0e9e3" />
              ))}
              <polyline
                points={chartPoints}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div aria-hidden="true" className="flex flex-col justify-between tabular-nums">
              {indexTicks.map(tick => <span key={tick}>{tick}</span>)}
            </div>
            <div aria-hidden="true" className="col-start-1 mt-1 flex justify-between">
              <span>첫 거래일</span>
              <span>분석 기준일</span>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 items-center gap-x-3 gap-y-2 rounded-md bg-mint p-3 text-xs tabular-nums sm:grid-cols-4">
            <div>
              <dt className="text-copy">가장 닮았던 과거</dt>
              <dd className="mt-0.5 font-bold">{bestCase.date}</dd>
            </div>
            <div className="flex flex-wrap gap-x-1 font-bold">
              <dt>유사도</dt>
              <dd>{bestCase.similarity.toFixed(3)}</dd>
            </div>
            <div className="flex flex-wrap gap-x-1 font-bold text-down">
              <dt>이후 20거래일</dt>
              <dd>{percent(bestCase.returnRate, true)}</dd>
            </div>
            <div className="flex flex-wrap gap-x-1 font-bold text-down">
              <dt>최대낙폭</dt>
              <dd>{percent(bestCase.maxDrawdown)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-xs text-copy">
        분석 화면 예시 · {analysisExample.label}
      </figcaption>
    </figure>
  );
}
