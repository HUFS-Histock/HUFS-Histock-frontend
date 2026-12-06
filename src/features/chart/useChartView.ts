import { useEffect, useState } from "react";
import type { Analysis, Case } from "../../lib/api";
import type { PriceData } from "./usePriceData";
import { chartAfter } from "./afterView";

/**
 * 차트 화면 상태: 캔들/선, 조회 기간, Top 5 비교, 케이스 호버·선택.
 * 시세 데이터(usePriceData)와 분석 결과에서 파생되는 캔들 윈도우도 함께 계산한다.
 */
export function useChartView(
  prices: PriceData,
  result: Analysis | null,
  displayDate: string | undefined,
  /** 종목을 바꿀 때 이어받는 보기 설정(차트 종류·기간·Top 5 비교·이후 구간 표시). 선택한 사례는 종목마다 다르므로 넘기지 않는다. */
  initial: { chartType: "candle" | "line"; period: number; compare: boolean; showAfter: boolean } | null = null,
) {
  const [chartType, setChartType] = useState<"candle" | "line">(initial?.chartType ?? "candle");
  const [chartReset, setChartReset] = useState(0);
  const [period, setPeriod] = useState(initial?.period ?? 120),
    [compare, setCompare] = useState(initial?.compare ?? false);
  const [hovered, setHovered] = useState<Case | null>(null),
    [selected, setSelected] = useState<Case | null>(null);
  // 기준일 이후 20거래일 표시(Top 5 비교 화면). 기본 켬, 사용자가 끄면 화면 안에서 유지된다.
  const [showAfter, setShowAfter] = useState(initial?.showAfter ?? true);

  // 새 분석 결과가 도착하면 이전 결과의 비교 선택을 버린다.
  useEffect(() => {
    setSelected(null);
    setHovered(null);
  }, [result]);

  // Escape 키로 케이스 비교 선택을 해제한다.
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(null);
        setHovered(null);
      }
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, []);

  function clearSelection() {
    setSelected(null);
    setHovered(null);
  }
  function resetComparison(hideTop5 = true) {
    clearSelection();
    if (hideTop5) setCompare(false);
  }
  /** 보조지표 적용: 20거래일 창으로 되돌리고 Top 5 비교를 띄운다. */
  function compareTop5() {
    setPeriod(20);
    setChartReset((value) => value + 1);
    setCompare(true);
    clearSelection();
  }
  /** 분석 패널의 비교 버튼: 차트를 다시 그리고 비교 모드로 연다. */
  function enterCompare() {
    setChartReset((value) => value + 1);
    setCompare(true);
    setHovered(null);
  }
  function pickPeriod(n: number) {
    setPeriod(n);
    setChartReset((value) => value + 1);
    setCompare(false);
    setHovered(null);
  }
  function hoverCase(c: Case | null) {
    if (!selected) setHovered(c);
  }
  function selectCase(c: Case) {
    setSelected(c);
    setHovered(null);
    setCompare(true);
  }

  const current20 = displayDate ? prices.windowAt(displayDate) : null;
  const last = displayDate ? (prices.windowAt(displayDate, 1)?.[0] ?? null) : null;
  const chartCount = hovered || compare || selected ? 20 : period;
  const chartCandles = displayDate
    ? prices.windowAt(displayDate, chartCount)
    : null;
  const historyCandles = displayDate ? prices.windowAt(displayDate, 240) : null;
  const pastCandles = (c: Case) => prices.windowAt(c.date);
  const availablePeriods = [20, 60, 120].filter(
    (n) => displayDate && prices.windowAt(displayDate, n),
  );
  const activePeriod = availablePeriods.includes(period) ? period : 20;
  const usableCandles =
    chartCandles ?? (chartCount !== 20 && !hovered ? current20 : null);
  /** AI가 이후 흐름을 줄 때(새 AI)만 쓸 수 있다. 이전 AI는 기존 20거래일 화면 그대로. */
  const afterAvailable = !!result?.query.after;
  /** Top 5 비교(겹쳐 보기·좌우 비교)에서 이후 구간을 그리는가. 20/60/120 일반 조회는 그대로 둔다. */
  const afterOn = showAfter && afterAvailable && (compare || !!hovered || !!selected);
  /** 차트에 넘길 이후 구간: 질의일은 current(관측분만), 사례는 past(실제 결과). */
  const afterSpec = (date: string | undefined, role: "past" | "current") =>
    afterOn && date ? chartAfter(prices.afterFor(date), role) : null;
  const selectedRank =
    selected && result
      ? result.cases.findIndex((c) => c.date === selected.date) + 1
      : 0;

  return {
    chartType,
    setChartType,
    period,
    compare,
    hovered,
    selected,
    selectedRank,
    resetKey: chartReset,
    displayDate,
    current20,
    last,
    availablePeriods,
    activePeriod,
    chartCount,
    chartCandles,
    usableCandles,
    historyCandles,
    pastCandles,
    showAfter,
    setShowAfter,
    afterAvailable,
    afterOn,
    afterSpec,
    hoverCase,
    selectCase,
    compareTop5,
    enterCompare,
    pickPeriod,
    resetComparison,
    clearSelection,
  };
}
