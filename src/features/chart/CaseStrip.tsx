import type { RefObject } from "react";
import type { Case } from "../../lib/api";

type Props = {
  cases: Case[];
  selected: Case | null;
  hovered: Case | null;
  onHover: (c: Case | null) => void;
  onSelect: (c: Case) => void;
  stripRef: RefObject<HTMLDivElement | null>;
  /** 이후 20거래일 표시 토글(AI가 이후 흐름을 줄 때만). */
  afterToggle?: { on: boolean; onToggle: () => void } | null;
};

export function CaseStrip({
  cases,
  selected,
  hovered,
  onHover,
  onSelect,
  stripRef,
  afterToggle = null,
}: Props) {
  return (
    <>
      <div className="comparison-hint">
        <span>Top {cases.length}에 마우스를 올리면 겹쳐 보기 · 클릭하면 좌우 비교</span>
        {afterToggle && (
          <button
            type="button"
            className="after-toggle"
            data-testid="after-toggle"
            aria-pressed={afterToggle.on}
            onClick={afterToggle.onToggle}
            title="D0(기준일) 오른쪽에 이후 20거래일을 붙여 봅니다. 과거 사례는 실제 결과, 현재는 관측된 날까지만 표시합니다."
          >
            이후 20거래일 {afterToggle.on ? "표시 중" : "숨김"}
          </button>
        )}
      </div>
      <div ref={stripRef} className="case-strip">
        {cases.map((c, i) => (
          <button
            key={c.date}
            aria-label={`${i + 1}위 ${c.date} 과거 차트 비교`}
            aria-pressed={selected?.date === c.date}
            className={
              selected?.date === c.date
                ? "active"
                : hovered?.date === c.date
                  ? "hovered"
                  : ""
            }
            onPointerEnter={() => onHover(c)}
            onPointerLeave={() => onHover(null)}
            onFocus={() => onHover(c)}
            onBlur={() => onHover(null)}
            onClick={() => onSelect(c)}
          >
            <b>{String(i + 1).padStart(2, "0")}</b> {c.date}
          </button>
        ))}
      </div>
    </>
  );
}
