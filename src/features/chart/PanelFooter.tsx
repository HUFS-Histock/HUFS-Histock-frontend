import type { Instrument } from "../../lib/tickers";

type Props = {
  instrument: Instrument;
  displayDate: string | undefined;
  /** 가격·거래량 출처 문구(제공자·조정 방식·시세 최신일 또는 상태). */
  priceText: string;
  source: "live" | "snapshot";
  /** 분석 결과가 있거나 로딩 중이어야 출처를 API로 표시한다. */
  hasAnalysis: boolean;
};

export function PanelFooter({
  instrument,
  displayDate,
  priceText,
  source,
  hasAnalysis,
}: Props) {
  return (
    <footer>
      <span data-testid="footer-instrument">
        {instrument.ticker} · {instrument.currency} · 일별 데이터 · {displayDate ?? "—"} 기준
      </span>
      <span data-testid="footer-sources">
        가격·거래량: {priceText} / 분석:{" "}
        {source === "snapshot" ? "저장본" : hasAnalysis ? "API" : "미제공"}
      </span>
    </footer>
  );
}
