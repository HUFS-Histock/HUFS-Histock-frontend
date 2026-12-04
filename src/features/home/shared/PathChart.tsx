type Props = {
  /** 누적 수익률(첫날 = 0). 화면에는 시작값 100으로 맞춰 그린다. */
  current: number[];
  past?: number[];
  label: string;
};

const W = 600,
  H = 220;
const X_TICKS = [
  [0, "D-19"],
  [5, "D-14"],
  [10, "D-9"],
  [15, "D-4"],
  [19, "기준일"],
] as const;

/** 분석 화면의 겹쳐 보기와 같은 규칙(시작 종가 = 100, 상대 거래일 정렬, 현재 파랑·과거 보라)의 정적 예시 차트. */
export function PathChart({ current, past, label }: Props) {
  const series = [current, ...(past ? [past] : [])].map((s) => s.map((v) => 100 * (1 + v)));
  const values = series.flat();
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const pad = (hi - lo) * 0.1 || 1;
  const min = lo - pad,
    max = hi + pad;
  const n = current.length;
  const x = (i: number) => (i / (n - 1)) * W;
  const y = (v: number) => ((max - v) / (max - min)) * H;
  const ticks = [0, 1, 2, 3, 4].map((i) => max - (i * (max - min)) / 4);
  const line = (s: number[]) => s.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <figure className="path-chart">
      <div className="path-chart-plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
          {ticks.map((t) => (
            <line key={t} x1="0" x2={W} y1={y(t)} y2={y(t)} stroke="#edf0f3" vectorEffect="non-scaling-stroke" />
          ))}
          {series[1] && (
            <polyline points={line(series[1])} fill="none" stroke="#9254de" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          )}
          <polyline points={line(series[0])} fill="none" stroke="#2584ff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="path-chart-y" aria-hidden="true">
          {ticks.map((t, i) => (
            <span key={t} style={{ top: `${(i / 4) * 100}%` }}>
              {t.toFixed(2)}
            </span>
          ))}
        </div>
      </div>
      <div className="path-chart-x" aria-hidden="true">
        {X_TICKS.map(([i, text]) => (
          <span key={text} style={{ left: `${(i / (n - 1)) * 100}%` }}>
            {text}
          </span>
        ))}
      </div>
    </figure>
  );
}
