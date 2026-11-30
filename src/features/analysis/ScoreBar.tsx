import { divergingBar } from "./evidence";

/** 가운데 0 기준의 −1~1 막대. 값은 옆의 숫자로도 표시하므로 장식 요소다. */
export function ScoreBar({ value }: { value: number | null }) {
  if (value === null) return <span className="score-bar empty" aria-hidden="true" />;
  const { left, width } = divergingBar(value);
  return (
    <span
      className="score-bar"
      aria-hidden="true"
      data-sign={value < 0 ? "negative" : "positive"}
    >
      <i style={{ left: `${left}%`, width: `${width}%` }} />
    </span>
  );
}
