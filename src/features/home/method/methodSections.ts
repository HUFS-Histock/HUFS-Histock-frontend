/**
 * 분석 방법 페이지의 번호 붙은 절 목록(목차와 본문이 같은 순서·앵커를 쓴다).
 * 서비스가 제공하는 분석 원리만 다룬다(연구 결과·판정은 연구 보고서에 있고 화면에 두지 않는다).
 * 이전 앵커(/method#method-b2·method-cnn·method-research 등)는 같은 내용이 있는 절로 가도록 별칭으로 남긴다.
 */
export const METHOD_SECTIONS: readonly { id: string; label: string; aliases?: readonly string[] }[] = [
  { id: "method-prep", label: "데이터 수집 및 전처리", aliases: ["method-validity"] },
  { id: "method-search", label: "유사 시장 분석", aliases: ["method-b2", "method-hybrid"] },
  { id: "method-multi", label: "AI 분석 구조", aliases: ["method-cnn", "method-research"] },
  { id: "method-risk", label: "위험 분석" },
  { id: "method-after", label: "과거 유사 시장 이후 흐름" },
];
