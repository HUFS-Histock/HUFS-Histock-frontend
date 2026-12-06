/**
 * Phase 16 연구(공통 CNN의 개별 주식 적용) 결과 수치. 출처: AI 연구 브랜치 exp/phase16-individual-stocks(커밋 bbf1f77)의
 * reports/phase16/REPORT.md·decision.json (2026-12-07, 사전 등록 SHA-256 a07b721a…). 화면에 보여 주는 고정 연구 결과이며 서버 응답이 아니다.
 * 숫자를 바꾸면 phase16.test.ts가 판정 규칙과의 일치를 함께 확인한다.
 *
 * 판정(사전 등록): 채택 = 모든 조건 통과 → 등록. 조건부 채택 = 하이브리드 − B2 95% CI 상한 < 0.010이지만 다른 조건 실패 → 미등록.
 * 보류 = 95% CI 상한 ≥ 0.010 → 미등록. 개별 주식 4개라 주 판정 CI는 Bonferroni 98.75%로 넓혔다.
 */
export type Phase16Verdict = "채택" | "조건부 채택" | "보류";

export type Phase16Stock = {
  ticker: string;
  /** 하이브리드(λ=0.25) − B2 변동성 오차 차이, 95% CI(20일 블록), Bonferroni 98.75% CI. */
  d1: { diff: number; lo: number; hi: number; bonfHi: number };
  /** 통과하지 못한 조건(화면 문구). 비면 모두 통과. */
  failed: string[];
  verdict: Phase16Verdict;
};

export const PHASE16 = {
  evalStart: "2022-01-03",
  evalEnd: "2026-11-05",
  evalDays: 1216,
  margin: 0.01,
  stocks: [
    { ticker: "NVDA", d1: { diff: -0.0619, lo: -0.0957, hi: -0.0277, bonfHi: -0.0196 }, failed: [], verdict: "채택" },
    { ticker: "MSFT", d1: { diff: -0.0379, lo: -0.0659, hi: -0.0087, bonfHi: -0.0011 }, failed: ["급락 확률(과거 평균 대비)"], verdict: "조건부 채택" },
    {
      ticker: "TSLA",
      d1: { diff: -0.0273, lo: -0.0542, hi: -0.0019, bonfHi: 0.0044 },
      failed: ["CNN > 무작위", "하이브리드 > 과거 평균", "급락 확률"],
      verdict: "조건부 채택",
    },
    {
      ticker: "AAPL",
      d1: { diff: -0.0216, lo: -0.0532, hi: 0.0101, bonfHi: 0.0218 },
      failed: ["비열등(상한 +0.0101)", "블록 40·60일", "CNN > 무작위", "하이브리드 > 과거 평균", "급락 확률"],
      verdict: "보류",
    },
  ] as Phase16Stock[],
  /** NVDA 2022년 이후 5% 급락(20거래일 최대낙폭) 실제 비율. 고정 기준이라 고변동 종목에서는 정보가 적다. */
  nvdaCrashRate: 0.875,
  /** NVDA–SPY 일간 수익률 상관(2022년 이후). */
  nvdaCorrelation: 0.72,
} as const;

/** 사전 등록 판정: 주 판정(95% 상한) → 보류, 실패 조건이 있으면 조건부 채택, 없으면 채택. 등록은 채택만. */
export function phase16Verdict(s: Pick<Phase16Stock, "d1" | "failed">, margin: number = PHASE16.margin): Phase16Verdict {
  if (s.d1.hi >= margin) return "보류";
  return s.failed.length > 0 ? "조건부 채택" : "채택";
}
