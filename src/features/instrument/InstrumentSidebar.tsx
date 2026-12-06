import { percent, price, tone } from "../../lib/format";
import type { PriceData } from "../chart/usePriceData";
import type { Instrument } from "../../lib/tickers";

type Props = {
  prices: PriceData;
  displayDate: string | undefined;
  instrument: Instrument;
};

export function InstrumentSidebar({ prices, displayDate, instrument: t }: Props) {
  const pair = displayDate ? prices.windowAt(displayDate, 2) : null;
  const last = pair?.[1] ?? (displayDate ? (prices.windowAt(displayDate, 1)?.[0] ?? null) : null);
  const previous = pair?.[0] ?? null;
  const change = last && previous ? last.close - previous.close : null;
  const changeRate =
    change !== null && previous ? change / previous.close : null;
  return (
    <aside className="sidebar">
      <small>‹ 미국 종목 / ETF</small>
      <div className="exchange">{t.exchange}</div>
      <div className="instrument" data-testid="instrument-heading">
        <span className="symbol-icon" data-long={t.ticker.length > 3 || undefined}>
          {t.ticker}
        </span>
        <div>
          <small>
            {t.ticker} · {t.kind}
          </small>
          <h1>{t.shortName}</h1>
        </div>
      </div>
      <div className="stock-price">
        {last ? price(last.close) : "—"} <span>{t.currency}</span>
      </div>
      <div className={`stock-change ${tone(change)}`}>
        {change !== null
          ? `${change < 0 ? "▼" : "▲"} ${price(Math.abs(change))} (${percent(changeRate, true)})`
          : "가격 데이터 미제공"}
      </div>
      <small>
        {displayDate ?? "—"} {last ? prices.labels.sidebar : "분석 기준"}
      </small>
      <dl>
        <dt>시세정보</dt>
        {[
          ["시가", last?.open],
          ["고가", last?.high],
          ["저가", last?.low],
          ["전일 종가", previous?.close],
        ].map(([label, value]) => (
          <dd key={label}>
            <span>{label}</span>
            <b className={typeof value === "number" && previous ? tone(value - previous.close) : undefined}>{typeof value === "number" ? price(value) : "—"}</b>
          </dd>
        ))}
        <dd>
          <span>거래량</span>
          <b>{last?.volume.toLocaleString("en-US") ?? "—"}</b>
        </dd>
      </dl>
      <dl>
        <dt>종목정보</dt>
        <dd>
          <span>기초지수</span>
          <b>{t.underlying}</b>
        </dd>
        <dd>
          <span>거래 통화</span>
          <b>{t.currency}</b>
        </dd>
        <dd>
          <span>분석 대상</span>
          <b>{t.ticker}</b>
        </dd>
        <dd>
          <span>위험 추정 지수</span>
          <b data-testid="sidebar-harx-index">{t.harxVol ?? "—"}</b>
        </dd>
      </dl>
      <div className="sidebar-tip">
        <b>차트에 과거의 맥락을 더해요</b>
        <p>
          보조지표에서 AI 분석을 켜면
          <br />
          변동성 · 급락 위험 · 수익률 범위를
          <br />
          함께 살펴볼 수 있어요.
        </p>
      </div>
    </aside>
  );
}
