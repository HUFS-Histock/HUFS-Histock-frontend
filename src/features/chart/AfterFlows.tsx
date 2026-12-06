import { useEffect, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import type { Case } from "../../lib/api";
import { percent, tone } from "../../lib/format";
import { scoreText } from "../analysis/evidence";
import { flowSeries, medianPath, niceTicks } from "./afterView";
import type { AfterSource } from "./afterView";

type Props = {
  cases: Case[];
  afterFor: (date: string) => AfterSource | null;
  /** 위험 계산에 쓴 이웃 수(risk.n_neighbors). 표시 사례 수와 다를 수 있어 따로 밝힌다. */
  neighbors: number | null;
  selectedDate: string | null;
};

const R = 14, T = 14, B = 26;

/**
 * Top 5 사례의 이후 20거래일 흐름 비교(D0 종가 = 0%, AI 누적 수익률).
 * 사례별 색·범례·표시 토글, 최종 수익률·최대낙폭, 선택적인 Top 5 중앙값(예측·신뢰구간 아님)을 보여 준다.
 */
export function AfterFlows({ cases, afterFor, neighbors, selectedDate }: Props) {
  const series = flowSeries(cases, afterFor);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [median, setMedian] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  // 메인 차트와 같은 방식: 화면 폭에 맞춘 viewBox(글자가 지나치게 커지거나 작아지지 않게)
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const W = mobile ? 520 : 1080, H = mobile ? 260 : 280, L = mobile ? 52 : 56;
  const drawable = series.filter((s) => s.values);
  if (!drawable.length) return null;
  const visible = drawable.filter((s) => !hidden.has(s.date));
  const days = Math.max(...drawable.map((s) => s.values!.length)) - 1; // 보통 20
  const mid = median ? medianPath(drawable.map((s) => s.values!)) : [];
  const all = [0, ...visible.flatMap((s) => s.values!), ...mid.filter((v): v is number => v !== null)];
  const grid = niceTicks(Math.min(...all), Math.max(...all));
  const min = grid[0], max = grid[grid.length - 1];
  const x = (k: number) => L + (k / days) * (W - L - R);
  const y = (v: number) => T + ((max - v) / (max - min)) * (H - T - B);
  const path = (values: (number | null)[]) =>
    values.map((v, k) => (v === null ? "" : `${k === 0 || values[k - 1] === null ? "M" : "L"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`)).join(" ");
  const readoutDay = cursor ?? days;

  function move(event: PointerEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (point.x < L - 6 || point.x > W - R + 6) return setCursor(null);
    setCursor(Math.max(0, Math.min(days, Math.round(((point.x - L) / (W - L - R)) * days))));
  }
  function key(event: KeyboardEvent<SVGSVGElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const current = cursor ?? days;
    setCursor(event.key === "Home" ? 0 : event.key === "End" ? days : Math.max(0, Math.min(days, current + (event.key === "ArrowLeft" ? -1 : 1))));
  }
  function toggle(date: string) {
    setHidden((previous) => {
      const next = new Set(previous);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  }

  return (
    <section className="after-flows" data-testid="after-flows" aria-label={`Top ${cases.length} 사례의 이후 ${days}거래일 흐름 비교`}>
      <div className="after-flows-head">
        <h3>
          Top {cases.length} 사례의 이후 {days}거래일 흐름 <small>D0 종가 = 0% · 과거 실제 결과</small>
        </h3>
        <button type="button" className="text-button" aria-pressed={median} data-testid="after-median-toggle" onClick={() => setMedian((v) => !v)}>
          Top {cases.length} 중앙값 {median ? "숨기기" : "보기"}
        </button>
      </div>
      <div className="after-flows-readout" data-testid="after-flows-readout" aria-live="off">
        <b>D+{readoutDay}</b>
        {visible.map((s) => (
          <span key={s.date}>
            <i style={{ background: s.color }} aria-hidden="true" />
            {String(s.rank).padStart(2, "0")} {percent(s.values![readoutDay] ?? null, true)}
          </span>
        ))}
        {median && mid[readoutDay] != null && (
          <span>
            <i className="median" aria-hidden="true" />
            중앙값 {percent(mid[readoutDay], true)}
          </span>
        )}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        tabIndex={0}
        aria-label={`사례별 D0 종가 대비 누적 수익률. 화살표 키로 거래일 이동. ${visible.map((s) => `${s.rank}위 ${s.date} 이후 ${days}거래일 ${percent(s.finalReturn, true)}`).join(", ")}`}
        onPointerMove={move}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={key}
        onBlur={() => setCursor(null)}
      >
        {grid.map((v) => (
          <g key={v}>
            <path d={`M${L} ${y(v)}H${W - R}`} stroke="#edf0f3" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end">{percent(v, true)}</text>
          </g>
        ))}
        <path data-testid="after-flows-zero" d={`M${L} ${y(0)}H${W - R}`} stroke="#9aa1ab" />
        {Array.from({ length: Math.floor(days / 5) + 1 }, (_, i) => i * 5).map((k) => (
          <text key={k} x={x(k)} y={H - 8} textAnchor="middle">{k === 0 ? "D0" : `D+${k}`}</text>
        ))}
        {mid.length > 0 && (
          <path data-testid="after-flows-median" d={path(mid)} stroke="#5b6370" strokeWidth="2" strokeDasharray="6 4" fill="none" />
        )}
        {visible.map((s) => (
          <path
            key={s.date}
            data-testid="after-flow-line"
            data-date={s.date}
            d={path(s.values!)}
            stroke={s.color}
            strokeWidth={s.date === selectedDate ? 3.2 : 2}
            fill="none"
            strokeLinejoin="round"
          />
        ))}
        {cursor !== null && (
          <g pointerEvents="none">
            <path d={`M${x(cursor)} ${T}V${H - B}`} stroke="#b9bec8" strokeDasharray="4 4" />
            {visible.map((s) => s.values![cursor] != null && (
              <circle key={s.date} cx={x(cursor)} cy={y(s.values![cursor])} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
      <ul className="after-flows-legend">
        {series.map((s) => (
          <li key={s.date}>
            <button
              type="button"
              data-testid="after-flow-toggle"
              aria-pressed={!!s.values && !hidden.has(s.date)}
              disabled={!s.values}
              className={s.date === selectedDate ? "selected" : undefined}
              onClick={() => toggle(s.date)}
              aria-label={`${s.rank}위 ${s.date} 이후 흐름 ${hidden.has(s.date) ? "보이기" : "숨기기"}`}
            >
              <i style={{ background: s.values ? s.color : "#c9ced6" }} aria-hidden="true" />
              <b>{String(s.rank).padStart(2, "0")}</b>
              <span className="date">{s.date}</span>
              <span>유사도 {scoreText(s.similarity)}</span>
              <span>
                이후 {days}거래일 <em className={tone(s.finalReturn)}>{percent(s.finalReturn, true)}</em>
              </span>
              <span>최대낙폭 {percent(s.maxDrawdown)}</span>
              {!s.values && <span>흐름 미표시</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="after-flows-note">
        표시 사례 Top {cases.length}의 과거 실제 결과입니다. 수익률은 각 사례 기준일(D0) 종가 대비이고, 최종 수익률·최대낙폭은 분석 응답의 값과 같습니다.
        {neighbors !== null && ` 급락 확률·수익률 분위 같은 위험 지표는 이웃 ${neighbors}개로 따로 계산해요.`}
        {median && ` 중앙값은 이 ${cases.length}개 사례의 거래일별 중앙값일 뿐, 미래 예측이나 신뢰구간이 아닙니다.`}
      </p>
    </section>
  );
}
