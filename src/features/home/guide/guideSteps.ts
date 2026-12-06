/**
 * 이용 가이드 10단계의 순서·앵커·목차 이름(목차와 본문이 같은 목록을 쓴다).
 * - id는 /guide#id 주소의 앵커다. 홈의 이전 링크(#spy·#chart·#compare·#indicators)가 계속 같은 뜻의 단계로 가도록
 *   chart·compare·indicators는 그대로 두고, 이전 1단계(#spy)는 종목 선택 단계의 별칭(aliases)으로 남긴다.
 * - 순서는 시장 분석 화면을 실제로 쓰는 흐름(종목 → 기준일 → 방식 → 차트 → 사례 → 근거·상태)이다.
 */
export type GuideStepMeta = { id: string; toc: string; aliases?: readonly string[] };

export const GUIDE_STEPS: readonly GuideStepMeta[] = [
  { id: "ticker", toc: "종목 검색·선택", aliases: ["spy"] },
  { id: "date", toc: "기준일 선택" },
  { id: "method", toc: "분석 방식 선택" },
  { id: "chart", toc: "실제 차트 확인" },
  { id: "top5", toc: "유사 사례 Top 5" },
  { id: "hover", toc: "겹쳐 보기" },
  { id: "compare", toc: "나란히 비교" },
  { id: "after", toc: "이후 20거래일" },
  { id: "indicators", toc: "위험 지표·AI 근거" },
  { id: "reliability", toc: "데이터 신뢰성" },
];

/** 0부터 센 순서 → "01"~"10". 목차 번호와 본문의 STEP 번호가 같은 값을 쓴다. */
export const stepNo = (index: number): string => String(index + 1).padStart(2, "0");

/** 앵커(별칭 포함)가 가리키는 단계 위치. 없으면 -1. */
export function stepIndexOf(anchor: string): number {
  return GUIDE_STEPS.findIndex((s) => s.id === anchor || (s.aliases ?? []).includes(anchor));
}
