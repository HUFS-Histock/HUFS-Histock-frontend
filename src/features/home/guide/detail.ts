import { createElement } from "react";
import { percent } from "../../../lib/format";
import { analysisExample } from "../shared/analysisExample";

const panelClassName = "rounded-xl bg-panel p-4 sm:p-5";

export function step1Detail() {
  return createElement(
    "div", { className: panelClassName },
    createElement("p", { className: "text-xs text-muted" }, "분석 대상"),
    createElement(
      "div", { className: "mt-3 rounded-md bg-white px-3 py-3" },
      createElement("p", { className: "font-bold" }, "SPY"),
      createElement("p", { className: "mt-1 text-sm text-muted" }, "SPDR S&P 500 · 미국 ETF"),
      createElement("p", { className: "mt-2 text-xs text-copy" }, `분석 예시 · ${analysisExample.label}`),
    ),
  );
}

export function step2Detail() {
  return createElement(
    "div", { className: panelClassName },
    createElement("p", { className: "font-bold" }, "차트·시세"),
    createElement(
      "div", { className: "mt-3 flex flex-wrap items-center gap-2" },
      createElement("span", { className: "rounded-md bg-mint-strong px-2.5 py-1.5 text-sm font-bold text-accent" }, "일봉 기준"),
      createElement("span", { className: "rounded-md bg-white px-2.5 py-1.5 text-sm text-muted" }, "시세 미제공 시 누적 수익률 선"),
    ),
    createElement("p", { className: "mt-4 text-xs leading-relaxed text-muted" }, "모델의 비교 구간은 조회 기간을 바꿔도 20거래일입니다."),
  );
}

export function step3Detail() {
  const cases = analysisExample.cases.slice(0, 3);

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
      createElement("tbody", null, cases.map(({ date, similarity, returnRate }, index) => createElement(
        "tr", { key: date, className: index === 0 ? "bg-mint-strong" : "bg-white" },
        createElement("th", { className: `rounded-l-md px-2 py-2.5 text-left ${index === 0 ? "font-bold" : "font-medium"}`, scope: "row" }, date),
        createElement("td", { className: "px-2 py-2.5 text-center font-semibold" }, similarity.toFixed(3)),
        createElement("td", { className: `rounded-r-md px-2 py-2.5 text-center font-semibold ${returnRate < 0 ? "text-down" : "text-up"}` }, percent(returnRate, true)),
      ))),
    ),
    createElement("p", { className: "mt-3 text-xs text-muted" }, `상위 3개 미리보기 · ${analysisExample.label}`),
  );
}

export function step4Detail() {
  const indicators = [
    { label: "변동성 추정", value: percent(analysisExample.volatility) },
    { label: "급락 추정 확률", value: percent(analysisExample.crashProbability) },
    { label: "수익률 중앙값", value: percent(analysisExample.returnQuantiles.p50, true) },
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
    createElement("p", { className: "mt-4 text-xs leading-relaxed text-muted" }, `분석 결과 예시 · ${analysisExample.label}`),
  );
}
