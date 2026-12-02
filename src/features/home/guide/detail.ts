import { createElement } from "react";

const panelClassName = "rounded-xl bg-panel p-4 sm:p-5";

export function step1Detail() {
  return createElement(
    "div", { className: panelClassName },
    createElement("p", { className: "text-xs text-muted" }, "종목 검색"),
    createElement(
      "div", { className: "mt-2 flex justify-between rounded-md border border-[#bddac9] bg-white px-3 py-2.5 text-sm" },
      createElement("span", { className: "font-bold" }, "SPY"),
      createElement("span", { className: "font-bold text-accent" }, "검색"),
    ),
    createElement(
      "div", { className: "mt-3 rounded-md bg-white px-3 py-3" },
      createElement("p", { className: "font-bold" }, "SPY"),
      createElement("p", { className: "mt-1 text-sm text-muted" }, "SPDR S&P 500 · 미국 ETF"),
    ),
  );
}

function chartOptions(options: string[], selected: string) {
  return createElement(
    "div", { className: "flex flex-wrap gap-1.5" },
    options.map(option => createElement("span", {
      key: option,
      className: `rounded-md px-2.5 py-1.5 text-sm ${option === selected ? "bg-mint-strong font-bold text-accent" : "bg-white text-muted"}`,
    }, option)),
  );
}

export function step2Detail() {
  return createElement(
    "div", { className: panelClassName },
    createElement("p", { className: "font-bold" }, "차트·시세"),
    createElement(
      "div", { className: "mt-3 flex flex-wrap justify-between gap-2" },
      chartOptions(["일", "주", "월"], "일"),
      chartOptions(["캔들", "선"], "캔들"),
    ),
    createElement(
      "div", { className: "mt-3 flex flex-wrap items-center gap-2" },
      createElement("span", { className: "text-xs text-muted" }, "조회 기간"),
      chartOptions(["1개월", "3개월", "6개월", "1년", "전체"], "6개월"),
    ),
    createElement("p", { className: "mt-4 text-xs leading-relaxed text-muted" }, "차트 조회 기간과 유사 패턴 분석 구간을 구분해서 확인하세요."),
  );
}

export function step3Detail() {
  const cases = [
    { date: "2018.10.15", similarity: "0.721", returnRate: "−0.7%", highlighted: true, color: "text-down" },
    { date: "2018.08.15", similarity: "0.700", returnRate: "+3.2%", highlighted: false, color: "text-up" },
    { date: "2018.06.27", similarity: "0.688", returnRate: "+5.2%", highlighted: false, color: "text-up" },
  ];

  return createElement(
    "div", { className: panelClassName },
    createElement("p", { className: "mb-2 font-bold" }, "비슷했던 과거의 순간"),
    createElement(
      "table", { className: "w-full border-separate border-spacing-y-1 text-left text-sm tabular-nums" },
      createElement(
        "thead", { className: "text-xs text-muted" },
        createElement(
          "tr", null,
          createElement("th", { className: "px-2 pt-1 pb-2 font-medium", scope: "col" }, "기준일"),
          createElement("th", { className: "px-2 pt-1 pb-2 font-medium text-center", scope: "col" }, "유사도"),
          createElement("th", { className: "px-2 pt-1 pb-2 font-medium text-center", scope: "col" }, "이후 20거래일 수익률"),
        ),
      ),
      createElement("tbody", null, cases.map(({ date, similarity, returnRate, highlighted, color }) => createElement(
        "tr", { key: date, className: highlighted ? "bg-mint-strong" : "bg-white" },
        createElement("th", { className: `rounded-l-md px-2 py-2.5 text-left ${highlighted ? "font-bold" : "font-medium"}`, scope: "row" }, date),
        createElement("td", { className: "px-2 py-2.5 text-center font-semibold" }, similarity),
        createElement("td", { className: `rounded-r-md px-2 py-2.5 text-center font-semibold ${color}` }, returnRate),
      ))),
    ),
  );
}

export function step4Detail() {
  const indicators = [
    { label: "변동성 추정", value: "14.5%" },
    { label: "급락 추정 확률", value: "24.5%" },
    { label: "수익률 중앙값", value: "+1.7%" },
  ];

  return createElement(
    "div", { className: panelClassName },
    createElement(
      "div", { className: "flex flex-wrap items-center justify-between gap-2" },
      createElement("p", { className: "font-bold" }, "HISTOCK AI"),
      createElement("span", { className: "rounded-md bg-mint-strong px-3 py-1 text-xs font-bold text-accent" }, "AI 분석 켜짐"),
    ),
    createElement("dl", { className: "mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" }, indicators.map(({ label, value }) => createElement(
      "div", { key: label, className: "rounded-md bg-white p-2.5" },
      createElement("dt", { className: "text-xs text-muted" }, label),
      createElement("dd", { className: "mt-2 text-lg font-extrabold tabular-nums" }, value),
    ))),
    createElement("p", { className: "mt-4 text-xs leading-relaxed text-muted" }, "예시 스냅샷 · 각 지표의 기준과 분석 기준일을 함께 확인하세요."),
  );
}
