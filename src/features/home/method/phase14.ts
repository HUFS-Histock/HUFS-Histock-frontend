/**
 * Phase 14 연구(공통 CNN의 QQQ 적용) 결과 수치. 출처: AI worktree ai-phase14-common의 reports/phase14/REPORT.md,
 * decision.json, tables/supplement_sensitivity.csv · tables/regimes_T.csv (2026-12-06 작성, 사전 등록 SHA-256 4cca6a87…).
 * 화면에 보여 주는 고정 연구 결과이며 서버 응답이 아니다. 숫자를 바꾸면 phase14.test.ts의 판정 일치 검사가 함께 확인한다.
 *
 * 주 지표(S1 logvol MAE): 유사 사례 10개의 이후 20거래일 로그 실현변동성 평균과 실제 값의 절대 오차(낮을수록 좋음).
 */
export const PHASE14 = {
  evalStart: "2022-01-03",
  evalEnd: "2026-11-04",
  evalDays: 1215,
  /** 비열등 허용 한계: Hybrid − B2 차이의 95% CI 상한이 이 값보다 작으면 채택. */
  margin: 0.01,
  /** 주 판정 D1 = Hybrid(λ=0.25, seed 3개 앙상블) − B2, QQQ 입력 A(미국 VIX), 20일 블록 부트스트랩 5,000회. */
  d1: { diff: -0.0237, lo: -0.0542, hi: 0.0086, p: 0.13 },
  scores: { hybrid: 0.2536, b2: 0.2772, e7: 0.2736 },
  /** 같은 기간 SPY의 Hybrid − B2(참고, 판정 대상 아님). */
  spy: { diff: -0.0216, lo: -0.0589, hi: 0.0168 },
  /** 전이 손실: D1(QQQ) − D1(SPY). */
  transfer: { diff: -0.0021, lo: -0.0257, hi: 0.0203 },
  /** CNN 표현 확인: E7 − 무작위 임베딩. */
  e7VsRandom: { diff: -0.0808, lo: -0.1347, hi: -0.0263 },
  /** 급락 확률: 서비스 결합 Brier − 과거 평균 Brier. */
  crashBrier: { diff: -0.0227, lo: -0.0427, hi: -0.0036 },
  /** 사후 민감도(판정에 쓰지 않음): 부트스트랩 블록 길이별 같은 차이의 95% CI. 20일만 사전 등록. */
  blocks: [
    { block: 10, lo: -0.0488, hi: 0.002, preregistered: false },
    { block: 20, lo: -0.0542, hi: 0.0086, preregistered: true },
    { block: 40, lo: -0.0564, hi: 0.013, preregistered: false },
    { block: 60, lo: -0.0577, hi: 0.0144, preregistered: false },
  ],
  /** VIX 국면별 변동성 오차(QQQ, 평가 기간). */
  regimes: [
    { label: "VIX 15 미만", n: 276, b2: 0.177, e7: 0.2792, hybrid: 0.2405 },
    { label: "VIX 15~25", n: 767, b2: 0.3106, e7: 0.2843, hybrid: 0.2656 },
    { label: "VIX 25 초과", n: 172, b2: 0.2893, e7: 0.2173, hybrid: 0.2208 },
  ],
  /** HAR-X 변동성지수 입력 선택(2014~2021 롤링 변동성 오차, 낮을수록 좋음). */
  harxRolling: { vxn: 0.2992, both: 0.3071, vix: 0.3093 },
  /** 일간 수익률 상관(SPY–QQQ, 전체 기간). */
  correlation: 0.93,
} as const;

/** 사전 등록 판정 규칙: CI 상한 < 허용 한계 → 비열등(채택), CI 상한 < 0 → 이점 입증. */
export function verdict(hi: number, margin: number = PHASE14.margin): { nonInferior: boolean; superior: boolean } {
  return { nonInferior: hi < margin, superior: hi < 0 };
}

/** 부호 있는 소수 표기(음수는 유니코드 빼기 기호). 예: −0.0237, +0.0086. */
export function signed(v: number, digits = 4): string {
  if (v === 0) return (0).toFixed(digits);
  return `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(digits)}`;
}
