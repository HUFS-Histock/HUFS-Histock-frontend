import { useEffect, useId, useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { Candle } from "../../lib/api";
import { percent, price } from "../../lib/format";
import { dateTicks, geometry, movingAverage, normalized } from "./chartMath";
import { useChartViewport } from "./useChartViewport";
import { QuoteReadout } from "./QuoteReadout";

/**
 * 기준일(D0) 이후 구간. 있으면 x축이 입력 구간 뒤로 horizon거래일 늘고, D0 구분선과 이후 구역을 그린다.
 * - dates: 관측된 거래일(D+1부터). 그 뒤 칸은 '관측 전'으로 비워 둔다(값을 만들지 않음).
 * - returns: D0 종가 대비 누적 수익률(AI). null이면 선을 그리지 않는다(AI 결과값과 불일치).
 * - candles: 관측된 시세 일봉(대조 통과분). 있으면 캔들로, 없으면 D0 값에서 returns로 이어 그린다(재정규화 없음).
 */
export type ChartAfter = {
  horizon: number;
  dates: string[];
  returns: number[] | null;
  candles: Candle[] | null;
  /** 이후 구역 위쪽 문구(예: "이후 20거래일 · 실제 결과"). */
  label: string;
  /** 관측 전 칸의 문구. */
  pendingLabel?: string;
};
type Props = {
  candles: Candle[] | null;
  history?: Candle[] | null;
  path?: number[] | null;
  after?: ChartAfter | null;
  comparison?: {
    candles: Candle[] | null;
    path: number[] | null;
    date: string;
    after?: ChartAfter | null;
  } | null;
  single?: boolean;
  type: "candle" | "line";
  title: string;
  averages?: boolean;
  resetKey?: number;
  /** 일봉이 없어 거래량을 그리지 못할 때의 설명(시세 상태별 문구). */
  emptyNote?: string;
};
export function Chart({
  candles: sourceCandles,
  history,
  path,
  after = null,
  comparison,
  single = false,
  type,
  title,
  averages = false,
  resetKey = 0,
  emptyNote = "가격·거래량 데이터가 없어 시작값을 100으로 맞춘 누적 수익률을 표시합니다.",
}: Props) {
  const clipId = useId();
  const drag = useRef<{ id: number; x: number; start: number; key: string } | null>(null);
  const [cursor, setCursor] = useState<{ index: number; y: number | null } | null>(null);
  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width: 760px)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => { setCursor(null); }, [sourceCandles, path, after, comparison, type, mobile]);
  const width = mobile ? 520 : single ? 1080 : 650,
    height = mobile ? 310 : single ? 365 : 355;
  const fullRaw = sourceCandles?.map((p) => p.close) ?? path?.map((v) => 100 * (1 + v));
  const baseTotal = fullRaw?.length ?? 0;
  // 이후 구간 칸 수(관측 전 칸 포함). 입력 구간 뒤에 붙는다: 전역 위치 baseTotal−1 = D0, baseTotal + k = D+(k+1).
  const afterSlots = after && baseTotal ? after.horizon : 0;
  const observed = after ? Math.min(after.dates.length, afterSlots) : 0;
  const total = baseTotal + afterSlots;
  const afterKey = (a: ChartAfter | null | undefined) =>
    a ? `${a.horizon}/${a.dates.join(',')}/${a.candles ? 'c' : ''}${a.returns ? 'r' : ''}` : '';
  const dataKey = `${resetKey}:${sourceCandles?.map(p => p.date).join(',') ?? path?.join(',')}:${comparison?.date ?? ''}:${afterKey(after)}:${afterKey(comparison?.after)}`;
  const { chartRef, view, zoom, pan, reset } = useChartViewport({
    total,
    dataKey,
    width,
    height,
    onNavigate: () => setCursor(null),
  });
  const { count } = view;
  const position = view.start;
  const start = Math.floor(position);
  const fraction = position - start;
  const end = Math.min(total, Math.ceil(position + count));
  const zoomed = count < total;
  const comparisonRaw =
    comparison?.candles?.map((p) => p.close) ??
    comparison?.path?.map((v) => 100 * (1 + v));
  if (!fullRaw?.length)
    return (
      <div className="empty-chart" role="status">
        이 구간의 차트 데이터가 없습니다.
      </div>
    );
  if (comparison && !comparisonRaw)
    return (
      <div className="empty-chart" role="status">
        이 과거 구간의 비교 시계열이 제공되지 않았어요.
      </div>
    );
  const isRelative = Boolean(comparison) || !sourceCandles;
  // 이후 구간 값: 관측된 칸만 채운다. 시세 일봉이 있으면 그 종가를 입력 구간과 같은 기준(시작 종가 = 100 또는 가격)으로,
  // 없으면 D0 값 × (1 + D0 대비 누적 수익률)로 잇는다. D0에서 끊거나 다시 100으로 맞추지 않는다.
  const extend = (base: number[], spec: ChartAfter | null | undefined, closes: number[] | null, toUnit: (close: number) => number) => [
    ...base,
    ...Array.from({ length: afterSlots }, (_, k): number | null => {
      if (!spec || k >= Math.min(spec.dates.length, afterSlots)) return null;
      if (closes && closes[k] !== undefined) return toUnit(closes[k]);
      const r = spec.returns?.[k];
      return r === undefined || base.length === 0 ? null : base[base.length - 1] * (1 + r);
    }),
  ];
  const afterCandles = sourceCandles && after?.candles ? after.candles.slice(0, observed) : null;
  const slots: (Candle | null)[] | null = sourceCandles
    ? [...sourceCandles, ...Array.from({ length: afterSlots }, (_, k) => afterCandles?.[k] ?? null)]
    : null;
  const candles = slots?.slice(start, end) ?? null;
  // Compute indicators and normalization over the full input, then crop only the view.
  const allValues = extend(isRelative ? normalized(fullRaw) : fullRaw, after, afterCandles?.map((c) => c.close) ?? null,
    isRelative ? (c) => (c / fullRaw[0]) * 100 : (c) => c);
  const values = allValues.slice(start, end);
  const d0Value = afterSlots ? allValues[baseTotal - 1] : null;
  const pastBase = comparisonRaw ? normalized(comparisonRaw) : null;
  const comparisonAfter = pastBase && pastBase.length === baseTotal ? comparison?.after : null;
  const comparisonCloses = comparison?.candles && comparisonAfter?.candles ? comparisonAfter.candles.map((c) => c.close) : null;
  const past = pastBase && comparisonRaw
    ? extend(pastBase, comparisonAfter, comparisonCloses, (c) => (c / comparisonRaw[0]) * 100).slice(start, end)
    : null;
  const ma =
    averages && !isRelative
      ? [5, 20, 60, 120].map((n) =>
          [...movingAverage(history?.map((p) => p.close) ?? fullRaw, n).slice(-baseTotal), ...Array<null>(afterSlots).fill(null)].slice(start, end),
        )
      : [];
  const known = (series: (number | null)[]) => series.filter((v): v is number => v !== null);
  const ranges = past
    ? [...known(values), ...known(past)]
    : candles
      ? [
          ...candles.flatMap((p) => (p ? [p.low, p.high] : [])),
          ...known(ma.flat()),
          ...known(values),
        ]
      : known(values);
  const gap = Math.max(...ranges) - Math.min(...ranges) || 1;
  const min = Math.min(...ranges) - gap * 0.12,
    max = Math.max(...ranges) + gap * 0.12;
  const y = (v: number) => 24 + ((max - v) / (max - min)) * (height - 54);
  const { x: baseX, barWidth } = geometry(count, width, single, zoomed);
  const x = (i: number) => baseX(i) - fraction * (width - 94) / count;
  const line = (series: (number | null)[]) =>
    series
      .map((v, i) =>
        v === null
          ? ""
          : `${i === 0 || series[i - 1] === null ? "M" : "L"}${x(i).toFixed(2)} ${y(v).toFixed(2)}`,
      )
      .join(" ");
  const index = cursor === null ? null : Math.min(values.length - 1, cursor.index);
  const volumeMax = Math.max(1, ...(candles?.map((p) => p?.volume ?? 0) ?? [1]));
  /** 전역 위치 → D0 기준 상대 거래일 이름(D−19 … D0, D+1 …). */
  const dayName = (g: number) => {
    const n = g - (baseTotal - 1);
    return n > 0 ? `D+${n}` : `D${n}`;
  };
  const ticks = sourceCandles && !isRelative
    ? dateTicks([...sourceCandles.map(p => p.date), ...Array.from({ length: afterSlots }, (_, k) => slots?.[baseTotal + k]?.date ?? (k < observed ? after!.dates[k] : ''))], start, count)
    : afterSlots
      // 이후 구간이 있으면 D0에 맞춘 5거래일 간격(D−15, D−10, D−5, D0, D+5 …)
      ? values.flatMap((_, i) => (start + i - (baseTotal - 1)) % (count <= 15 ? 1 : 5) === 0 ? [{ index: i, text: dayName(start + i) }] : [])
      : values.flatMap((_, i) => i % (count <= 15 ? 1 : 5) === 0
        ? [{ index: i, text: `D${start + i - total + 1}` }] : []);
  function beginDrag(event: PointerEvent<SVGSVGElement>) {
    if (!zoomed || event.button !== 0) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const priceArea = event.currentTarget.dataset.zoomPlot === 'price';
    if (point.x < 22 || point.x > width - 72 || point.y < (priceArea ? 24 : 1) || point.y > (priceArea ? height - 30 : 97)) return;
    drag.current = { id: event.pointerId, x: point.x, start: position, key: dataKey };
    event.currentTarget.setPointerCapture(event.pointerId);
    setCursor(null);
  }
  function endDrag(event: PointerEvent<SVGSVGElement>) {
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  const label = (i: number) =>
    isRelative ? dayName(start + i) : candles![i]?.date.slice(5) ?? dayName(start + i);
  function moveCursor(event: PointerEvent<SVGSVGElement>, priceArea: boolean) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    // Account for SVG scaling and letterboxing, including fullscreen layouts.
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (drag.current?.id === event.pointerId) {
      if (drag.current.key === dataKey) pan(drag.current.start - (point.x - drag.current.x) / ((width - 94) / count));
      return;
    }
    const top = priceArea ? 24 : 1, bottom = priceArea ? height - 30 : 97;
    if (point.x < 22 || point.x > width - 72 || point.y < top || point.y > bottom) {
      setCursor(null);
      return;
    }
    let nearest = 0;
    for (let i = 1; i < values.length; i++)
      if (Math.abs(x(i) - point.x) < Math.abs(x(nearest) - point.x)) nearest = i;
    setCursor({ index: nearest, y: priceArea ? point.y : null });
  }
  const cursorValue = cursor?.y == null ? null : max - (cursor.y - 24) / (height - 54) * (max - min);
  const labelStyle = { fill: '#fff', fontSize: mobile ? 14 : 12 };
  // 기본 표시는 기준일(D0) 일봉이다. 이후 구간이 붙어도 마지막 칸(D+20)이 아니라 기준일을 보여 준다.
  const quoteIndex = index ?? (afterSlots ? Math.max(0, Math.min(values.length - 1, baseTotal - 1 - start)) : values.length - 1);
  const quote = candles?.[quoteIndex] ?? undefined;
  const historyIndex = quote ? history?.findIndex(p => p.date === quote.date) ?? -1 : -1;
  const previous = start + quoteIndex > 0 ? slots?.[start + quoteIndex - 1] ?? undefined : historyIndex > 0 ? history?.[historyIndex - 1] : undefined;
  // 이후 구역 좌표(보이는 범위 기준). 구분선은 D0와 D+1 사이, 관측 전 칸은 마지막 관측일 다음부터 오른쪽 끝까지.
  const plotRight = width - 72;
  const between = (g: number) => (x(g - start) + x(g + 1 - start)) / 2;
  const dividerX = afterSlots ? between(baseTotal - 1) : 0;
  const pendingX = afterSlots ? (observed >= afterSlots ? plotRight : between(baseTotal - 1 + observed)) : 0;
  const relativeText = (i: number) => {
    const v = values[i];
    if (v === null) return <>{label(i)} · 관측 전</>;
    const afterDay = start + i >= baseTotal && d0Value !== null;
    return <>{label(i)} · 지수 <b>{price(v)}</b>{afterDay && <> · D0 대비 {percent(v / d0Value - 1, true)}</>}</>;
  };
  const change = quote && previous ? quote.close - previous.close : null;
  const changeRate = change !== null && previous ? change / previous.close * 100 : null;
  const basis = `시작 종가 = 100 · 상대 거래일 정렬${afterSlots ? " · D0 이후는 D0 종가 대비" : ""}`;
  // 시세가 없고 크로스헤어도 없으면 첫 줄이 이미 기준을 보여 주므로, 과거 사례 범례 줄에서는 반복하지 않는다.
  const basisShown = !quote && index === null;
  return (
    <div ref={chartRef} className="chart" data-testid="chart" data-count={count} data-start={start} data-position={position} data-total={total} data-zoomed={zoomed}
      tabIndex={zoomed ? 0 : undefined} role="region" aria-label={`${title} 차트 탐색`}
      onKeyDown={event => {
        if (event.target !== event.currentTarget || !zoomed) return;
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        pan(event.key === 'Home' ? 0 : event.key === 'End' ? total - count : position + (event.key === 'ArrowLeft' ? -1 : 1));
      }}>
      {quote ? <QuoteReadout title={title} quote={quote} change={change} changeRate={changeRate} /> : <div className="chart-readout" aria-live="off">
        {index === null ? (
          <span>{basis}</span>
        ) : (
          <span>
            {relativeText(index)}
          </span>
        )}
      </div>}
      {past && <div className="chart-readout">{!basisShown && <span>{basis}</span>}<span className="past">┄ 과거 {comparison?.date}{comparisonAfter ? " · 이후 20거래일 실제 결과" : ""}</span></div>}
      {averages && !isRelative && (
        <div className="ma-legend">
          이동평균　
          {[5, 20, 60, 120]
            .filter((_, i) => ma[i]?.some(v => v !== null))
            .map((n, i) => (
              <span
                key={n}
                style={{
                  color: ["#61c943", "#ff5965", "#ff9b43", "#ac6eef"][i],
                }}
              >
                {n}　
              </span>
            ))}
        </div>
      )}
      {!candles && (
        <div className="volume-unavailable" data-testid="volume-unavailable">
          {emptyNote}
        </div>
      )}
      <svg
        data-zoom-plot="price"
        onPointerDown={beginDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={() => { drag.current = null; }}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title} ${isRelative ? "정규화 선" : type === "candle" ? "캔들" : "선"} 차트${afterSlots ? `, 기준일 이후 ${afterSlots}거래일 중 ${observed}거래일 관측` : ""}`}
        onPointerLeave={() => setCursor(null)}
        onPointerMove={(event) => moveCursor(event, true)}
      >
        {afterSlots > 0 && (
          <g data-testid="after-zone" data-observed={observed} data-horizon={afterSlots} pointerEvents="none"
            clipPath={`url(#${clipId}-price)`}>
            <defs>
              <pattern id={`${clipId}-pending`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="8" height="8" fill="#fafbfc" />
                <path d="M0 0V8" stroke="#e6e9ee" strokeWidth="2" />
              </pattern>
            </defs>
            <rect x={dividerX} y="24" width={Math.max(0, pendingX - dividerX)} height={height - 54} fill="#f3f5f8" />
            {observed < afterSlots && (
              <g data-testid="after-unobserved">
                <rect x={pendingX} y="24" width={Math.max(0, plotRight - pendingX)} height={height - 54} fill={`url(#${clipId}-pending)`} />
                <text className="after-pending" x={(pendingX + plotRight) / 2} y="60" textAnchor="middle">
                  {after?.pendingLabel ?? "관측 전"}
                </text>
              </g>
            )}
            <text className="after-label" x={dividerX + 6} y="40">{after?.label}</text>
          </g>
        )}
        {Array.from({ length: 5 }, (_, i) => {
          const v = max - (i / 4) * (max - min);
          return (
            <g key={i}>
              <path d={`M22 ${y(v)}H${width - 72}`} stroke="#edf0f3" />
              <text x={width - 62} y={y(v) + 4}>
                {v.toFixed(2)}
              </text>
            </g>
          );
        })}
        <defs><clipPath id={`${clipId}-price`}><rect x="22" y="24" width={width - 94} height={height - 54} /></clipPath></defs>
        {afterSlots > 0 && (
          <path data-testid="d0-divider" d={`M${dividerX} 24V${height - 30}`} stroke="#8b95a1" strokeDasharray="5 4"
            clipPath={`url(#${clipId}-price)`} pointerEvents="none" />
        )}
        <g clipPath={zoomed ? `url(#${clipId}-price)` : undefined}>
        {isRelative || type === "line" ? (
          <path
            data-testid="price-line"
            d={line(values.map((v, i) => (start + i < baseTotal ? v : null)))}
            stroke="#2584ff"
            strokeWidth="2"
            fill="none"
          />
        ) : (
          candles!.map((p, i) => p && (
            <g
              key={p.date}
              fill={p.close >= p.open ? "#f04452" : "#2584ff"}
              stroke={p.close >= p.open ? "#f04452" : "#2584ff"}
              opacity={start + i >= baseTotal ? 0.62 : undefined}
            >
              <path d={`M${x(i)} ${y(p.high)}V${y(p.low)}`} />
              <rect
                data-testid={start + i >= baseTotal ? "after-candle" : "candle"}
                x={x(i) - barWidth / 2}
                y={Math.min(y(p.open), y(p.close))}
                width={barWidth}
                height={Math.max(1, Math.abs(y(p.open) - y(p.close)))}
                stroke="none"
              />
            </g>
          ))
        )}
        {afterSlots > 0 && (isRelative || type === "line" || !afterCandles) && (
          // 이후 흐름: D0 점에서 이어 그린다(시세 일봉이 없으면 AI 누적 수익률). 입력 구간보다 옅게.
          <path
            data-testid="after-line"
            d={line(values.map((v, i) => (start + i >= baseTotal - 1 ? v : null)))}
            stroke="#2584ff"
            strokeWidth="2"
            strokeOpacity=".55"
            fill="none"
          />
        )}
        {ma.map((series, i) => (
          <path
            key={i}
            d={line(series)}
            fill="none"
            stroke={["#61c943", "#ff5965", "#ff9b43", "#ac6eef"][i]}
            strokeWidth="1.5"
          />
        ))}
        {past && (
          <path
            data-testid="comparison-line"
            d={line(past.map((v, i) => (start + i < baseTotal ? v : null)))}
            stroke="#9254de"
            strokeWidth="2"
            strokeDasharray="7 5"
            fill="none"
          />
        )}
        {past && comparisonAfter && afterSlots > 0 && (
          <path
            data-testid="comparison-after-line"
            d={line(past.map((v, i) => (start + i >= baseTotal - 1 ? v : null)))}
            stroke="#9254de"
            strokeWidth="2"
            strokeDasharray="3 4"
            fill="none"
          />
        )}
        </g>
        {index !== null && (
          <g pointerEvents="none">
            <path
              d={`M${x(index)} 24V${height - 30}`}
              stroke="#b9bec8"
              strokeDasharray="4 4"
            />
            {cursor?.y != null && cursorValue !== null && <>
              <path d={`M22 ${cursor.y}H${width - 72}`} stroke="#b9bec8" strokeDasharray="4 4" />
              <g data-testid="crosshair-price" aria-label={isRelative ? '마우스 위치 지수' : '마우스 위치 가격'}>
                <path d={`M${width - 72} ${cursor.y}l8 -11H${width}v22H${width - 64}Z`} fill="#93979c" />
                <text x={width - 33} y={cursor.y} textAnchor="middle" dominantBaseline="central" style={labelStyle}>{price(cursorValue)}</text>
              </g>
            </>}
          </g>
        )}
      </svg>
      {candles ? (
        <>
          <div className="volume-label">
            {past ? "현재 구간 " : ""}거래량 · 주{!single && " · 독립 축"}
          </div>
          <svg
            data-zoom-plot="volume"
            onPointerDown={beginDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={() => { drag.current = null; }}
            viewBox={`0 0 ${width} 105`}
            role="img"
            aria-label={`${title} 거래량`}
            onPointerMove={(event) => moveCursor(event, false)}
            onPointerLeave={() => setCursor(null)}
          >
            <path d={`M22 1H${width - 72}`} stroke="#e8eaee" />
            <defs><clipPath id={`${clipId}-volume`}><rect x="22" y="1" width={width - 94} height="96" /></clipPath></defs>
            <g clipPath={zoomed ? `url(#${clipId}-volume)` : undefined}>
            {candles.map((p, i) => {
              if (!p) return null;
              const h = (p.volume / volumeMax) * 83;
              const afterDay = start + i >= baseTotal;
              return (
                <rect
                  data-testid={afterDay ? "after-volume-bar" : "volume-bar"}
                  key={p.date}
                  x={x(i) - barWidth / 2}
                  y={97 - h}
                  width={barWidth}
                  height={h}
                  fill={p.close >= p.open ? "#f04452" : "#2584ff"}
                  opacity={afterDay ? 0.62 : undefined}
                />
              );
            })}
            {afterSlots > 0 && <path data-testid="d0-divider-volume" d={`M${dividerX} 1V97`} stroke="#8b95a1" strokeDasharray="5 4" pointerEvents="none" />}
            </g>
            <text x={width - 62} y="16">
              {(volumeMax / 1e6).toFixed(1)}M
            </text>
            {index !== null && <path d={`M${x(index)} 1V97`} stroke="#b9bec8" strokeDasharray="4 4" pointerEvents="none" />}
          </svg>
        </>
      ) : null}
      <svg viewBox={`0 0 ${width} 26`} role="img" aria-label={`${title} 날짜 축`}>
        <defs><clipPath id={`${clipId}-dates`}><rect width={width - 72} height="26" /></clipPath></defs>
        <g clipPath={zoomed ? `url(#${clipId}-dates)` : undefined}>
        {ticks.map(tick => <text data-testid="date-tick" key={tick.index} x={x(tick.index)} y="16" textAnchor="middle">{tick.text}</text>)}
        </g>
        {index !== null && <g data-testid="crosshair-date" pointerEvents="none">
          <rect x={Math.max(0, Math.min(width - 112, x(index) - 56))} y="1" width="112" height="24" rx="2" fill="#93979c" />
          <text x={Math.max(56, Math.min(width - 56, x(index)))} y="13" dominantBaseline="central" textAnchor="middle" style={labelStyle}>{candles?.[index]?.date ?? label(index)}</text>
        </g>}
      </svg>
      <div className="chart-zoom-controls" role="group" aria-label={`${title} 차트 확대·축소`}>
        <span>휠 확대·축소 · 드래그/가로 스크롤 이동 · {Math.round(count)}/{total}거래일 표시</span>
        <button type="button" aria-label="차트 확대" disabled={count <= Math.min(5, total)} onClick={() => zoom(.8)}>＋</button>
        <button type="button" aria-label="차트 축소" disabled={!zoomed} onClick={() => zoom(1.25)}>−</button>
        <button type="button" aria-label="차트 배율 초기화" disabled={!zoomed} onClick={() => reset()}>원래 구간</button>
      </div>
    </div>
  );
}
