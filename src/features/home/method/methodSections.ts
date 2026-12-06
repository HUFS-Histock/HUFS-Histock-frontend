/**
 * 분석 방법 페이지의 번호 붙은 절 목록(목차와 본문이 같은 순서·앵커를 쓴다).
 * 이전 9개 절을 5개로 합쳤다. 합쳐진 절의 이전 앵커(/method#method-hybrid 등)는 같은 내용의 절로 가도록 별칭으로 남긴다.
 */
export const METHOD_SECTIONS: readonly { id: string; label: string; aliases?: readonly string[] }[] = [
  { id: "method-prep", label: "데이터와 시장 특징" },
  { id: "method-search", label: "유사 시장 검색", aliases: ["method-b2", "method-cnn", "method-hybrid"] },
  { id: "method-multi", label: "공통 CNN 다중 종목" },
  { id: "method-risk", label: "위험 추정·이후 20거래일", aliases: ["method-after"] },
  { id: "method-research", label: "연구 결과와 한계", aliases: ["method-validity"] },
];
