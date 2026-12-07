// 실제 분석 응답에서 옮긴 예시: 운영 AI(feat/cpi-first-release 계열, hybrid λ=0.25), SPY 2026-11-02, 2026-12-04 조회.
// 로컬 main AI(λ=0.5, 수정 CPI)는 같은 날짜에 다른 사례를 돌려준다. AI 모델·데이터가 바뀌면 같은 방식으로 다시 옮긴다.
// 화면에서는 항상 "예시"와 기준일을 함께 표시하고 실시간 시세처럼 보이지 않게 한다(가격은 넣지 않는다).
// Phase 15에서도 SPY 정책(λ=0.25·급락 0.75·HAR-X(VIX))은 그대로라 예시의 뜻은 같지만, 지난 날짜의 응답이므로 '현재 분석 아님'을 함께 적는다.
export const analysisExample = {
  label: "SPY · 2026.11.02 · 하이브리드(λ=0.25)",
  /** 화면 배지: 실제 서버 응답을 옮긴 과거 예시(설명용 그림과 구분). */
  kind: "실제 응답 예시",
  /** 화면에 함께 적는 예시 출처. */
  source: "운영 서버 응답(2026-12-04 조회)",
  /** 예시 아래에 붙이는 한 줄(지난 날짜의 응답임을 밝힌다). */
  note: "지난 날짜의 응답을 옮긴 예시이며 현재 분석이 아닙니다.",
  /** 분석 기준일(query.date). */
  date: "2026-11-02",
  /** 응답을 옮긴 날(운영 서버 조회일). */
  retrieved: "2026-12-04",
  methodDesc: "B2 통계 요약 + E7 CNN 임베딩 (λ=0.25, 기본)",
  /** query.path.spy_cum_return: 기준일까지 20거래일 SPY 누적 수익률(첫날 = 0). */
  cumulativeReturns: [
    0, -0.0024, -0.006623, -0.000667, -0.001271, -0.001386, -0.012181,
    -0.00937, -0.020331, -0.016186, -0.012887, -0.007701, -0.01942,
    -0.024542, -0.01761, -0.012104, -0.008702, -0.012489, -0.029997, -0.034643,
  ],
  /** query.vix, query.realized_vol_20d(연율화). */
  market: { vix: 21.15, realizedVol: 0.113515 },
  cases: [
    { date: "2022.09.02", similarity: 0.688923, returnRate: -0.061503, maxDrawdown: -0.127315 },
    { date: "2023.03.10", similarity: 0.68175, returnRate: 0.065464, maxDrawdown: -0.017046 },
    { date: "2023.09.29", similarity: 0.636565, returnRate: -0.0393, maxDrawdown: -0.058764 },
    { date: "2018.10.15", similarity: 0.623739, returnRate: -0.006669, maxDrawdown: -0.059155 },
    { date: "2018.08.15", similarity: 0.623426, returnRate: 0.032117, maxDrawdown: -0.013312 },
  ],
  /** cases[0].explain.path.spy_cum_return: 1위 사례(2022-09-02)까지 20거래일 누적 수익률. */
  topCasePath: [
    0, -0.003971, 0.01695, 0.01695, 0.034165, 0.038427, 0.040461, 0.033076, 0.036079, 0.022156,
    0.000872, -0.001549, 0.001647, 0.015787, -0.018596, -0.025085, -0.035788, -0.043124, -0.040122, -0.050243,
  ],
  /** cases[0].vix(1위 사례 기준일의 VIX). */
  topCaseVix: 25.47,
  /**
   * cases[0].explain.features 중 4개(이용 가이드 '현재와 과거의 시장 지표 비교' 예시): label·query·case·diff_sd를 그대로 옮김.
   * 로컬 서비스 AI(같은 SPY 정책, hybrid λ=0.25)의 같은 기준일 응답(2026-12-07 조회)에서 옮겼다. 1위 사례·유사도·VIX가 위 운영 예시와 같다.
   */
  topCaseFeatures: [
    { key: "vix", label: "VIX", query: 21.15, case: 25.47, diff_sd: 0.490604 },
    { key: "ret20", label: "최근 20일 수익률", query: -0.029336, case: -0.051346, diff_sd: 0.473022 },
    { key: "rv20", label: "최근 20일 변동성", query: 0.113515, case: 0.200886, diff_sd: 0.757125 },
    { key: "cpi", label: "물가상승률", query: 3.677921, case: 8.449856, diff_sd: 2.419885 },
  ],
  topCaseFeaturesRetrieved: "2026-12-07",
  /** actual: 기준일 이후 실제 관측된 20거래일 결과(응답을 옮긴 날 기준 관측 완료). */
  actual: { returnRate: -0.017351, maxDrawdown: -0.100416, crash: true },
  volatility: 0.157821,
  volatilityCases: 0.132601,
  crashProbability: 0.274843,
  crashBaseRate: 0.241845,
  crashModel: "0.75·HAR-X + 0.25·사례",
  returnQuantiles: { p10: -0.04152, p50: -0.000143, p90: 0.065964 },
  maxDrawdownMedian: -0.024256,
  neighbors: 10,
};
