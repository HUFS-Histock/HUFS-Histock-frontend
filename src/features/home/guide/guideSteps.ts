/**
 * 이용 가이드 5단계의 순서·앵커·목차 이름(목차와 본문이 같은 목록을 쓴다).
 * - 순서는 시장 분석 화면을 실제로 쓰는 흐름이다: 종목 → 기준일·방식 → 차트 → 유사 시장 비교 → 위험 지표·데이터 상태.
 * - id는 /guide#id 주소의 앵커다. 홈 바로가기(#ticker·#chart·#compare·#indicators)는 그대로 쓰고,
 *   합쳐진 이전 단계의 앵커(#spy·#method·#top5·#hover·#after·#reliability)는 같은 뜻의 단계로 가도록 별칭(aliases)으로 남긴다.
 */
export type GuideStepMeta = { id: string; toc: string; aliases?: readonly string[] };

export const GUIDE_STEPS: readonly GuideStepMeta[] = [
  { id: "ticker", toc: "종목 선택", aliases: ["spy"] },
  { id: "date", toc: "기준일·분석 방식", aliases: ["method"] },
  { id: "chart", toc: "주가 차트" },
  { id: "compare", toc: "유사 시장 비교", aliases: ["top5", "hover", "after"] },
  { id: "indicators", toc: "위험 지표·데이터 상태", aliases: ["reliability"] },
];

/** 0부터 센 순서 → "01"~"05". 목차 번호와 본문의 STEP 번호가 같은 값을 쓴다. */
export const stepNo = (index: number): string => String(index + 1).padStart(2, "0");

/** 앵커(별칭 포함)가 가리키는 단계 위치. 없으면 -1. */
export function stepIndexOf(anchor: string): number {
  return GUIDE_STEPS.findIndex((s) => s.id === anchor || (s.aliases ?? []).includes(anchor));
}
