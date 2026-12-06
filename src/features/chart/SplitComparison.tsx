import type { Analysis, Case } from "../../lib/api";
import { percent, tone } from "../../lib/format";
import { Chart } from "./Chart";
import type { ChartAfter } from "./Chart";
import type { PriceData } from "./usePriceData";
import { currentAfterText } from "./afterView";

type Props = {
  selected: Case;
  displayDate: string | undefined;
  prices: PriceData;
  result: Analysis | null;
  chartType: "candle" | "line";
  /** D0 이후 구간(이후 20거래일 표시를 켰고 AI가 이후 흐름을 줄 때). */
  pastAfter?: ChartAfter | null;
  currentAfter?: ChartAfter | null;
};

export function SplitComparison({
  selected,
  displayDate,
  prices,
  result,
  chartType,
  pastAfter = null,
  currentAfter = null,
}: Props) {
  const showAfter = !!(pastAfter || currentAfter);
  const pastCandles = prices.windowAt(selected.date);
  const current20 = displayDate ? prices.windowAt(displayDate) : null;
  return (
    <>
      <div className="split">
        <section>
          <h3 className="past">과거 · {selected.date}</h3>
          <Chart
            candles={pastCandles}
            history={prices.windowAt(selected.date, 21)}
            path={selected.path}
            after={pastAfter}
            type={chartType}
            title="과거"
            emptyNote={prices.emptyNoteFor(selected.date)}
          />
        </section>
        <section>
          <h3 className="current">현재 · {displayDate}</h3>
          <Chart
            candles={current20}
            history={displayDate ? prices.windowAt(displayDate, 21) : null}
            path={result?.query.path}
            after={currentAfter}
            type={chartType}
            title="현재"
            emptyNote={prices.emptyNoteFor(displayDate)}
          />
        </section>
      </div>
      <div className="selected-outcome">
        <b>선택한 과거 사례의 이후 20거래일</b>
        <p>
          수익률{" "}
          <span className={tone(selected.fwd_return_20d)}>
            {percent(selected.fwd_return_20d, true)}
          </span>{" "}
          · 최대낙폭 {percent(selected.fwd_max_drawdown_20d)}
        </p>
        {showAfter ? (
          <small data-testid="after-explain">
            D0 왼쪽은 기준일까지의 입력 20거래일, 오른쪽은 이후 20거래일입니다(이후 수익률은 D0 종가 대비, 실제 거래일 기준).
            과거 사례의 오른쪽은 이미 관측된 실제 결과입니다. {currentAfterText(result?.query.after ?? null)} 각 차트의 가격·거래량 축은 독립적입니다.
          </small>
        ) : (
          <small>
            차트는 기준일까지의 입력 구간입니다. 각 차트의 가격·거래량 축은
            독립적입니다.
          </small>
        )}
        {selected.summary && <p>{selected.summary}</p>}
      </div>
    </>
  );
}
