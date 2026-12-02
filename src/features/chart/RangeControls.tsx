type Props = {
  available: number[];
  activeValue: number;
  onPick: (period: number) => void;
};

export function RangeControls({ available, activeValue, onPick }: Props) {
  return (
    <div className="range-controls" role="group" aria-label="차트 조회 기간" aria-describedby="chart-range-note">
      <b>조회 기간</b>
      {[20, 60, 120].map((n) => (
        <button
          key={n}
          className={activeValue === n ? "active" : ""}
          disabled={!available.includes(n)}
          onClick={() => onPick(n)}
        >
          {n}거래일
        </button>
      ))}
      <small id="chart-range-note">조회 기간을 바꿔도 분석 구간은 20거래일입니다.</small>
    </div>
  );
}
