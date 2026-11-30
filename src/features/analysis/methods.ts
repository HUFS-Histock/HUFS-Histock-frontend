/** 분석 방식 내부 키 → 화면 표시 이름. 방식 선택 목록과 결과 제목이 같은 이름을 쓴다. */
export const METHOD_LABELS: Record<string, string> = {
  hybrid: "하이브리드",
  e7_cnn: "CNN 패턴",
  summary: "통계 요약",
};

/** 모르는 방식 키는 그대로 보여 준다(서버가 새 방식을 추가해도 화면이 비지 않게). */
export const methodLabel = (key: string): string => METHOD_LABELS[key] ?? key;
