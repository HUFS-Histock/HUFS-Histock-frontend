import { MethodSection } from "./MethodSection";

/** AI src/collect·src/features/align.py: 자료별 출처와 '그날 장 마감 때 알 수 있었던 값' 규칙. */
const SOURCES: [string, string, string][] = [
  ["종목 일봉 OHLCV", "종목별(SPY·QQQ) · 분할·배당 수정주가", "그날 종가"],
  ["VIX · VIX3M", "미국 공통 · CNN 입력 공포지수와 기간구조", "그날까지 관측된 가장 최근 값"],
  ["VXN", "QQQ 위험 추정(HAR-X) 입력 · 나스닥 100 변동성지수", "그날까지 관측된 가장 최근 값"],
  ["미국 국채 2년·10년 금리", "미국 공통 · 금리차 = 10년 − 2년", "그날까지 관측된 가장 최근 값"],
  ["CPI (ALFRED 최초 발표값)", "미국 공통 · 전년 대비 상승률", "실제 발표일부터, 나중 수정값은 쓰지 않음"],
  ["FOMC 일정·결정", "미국 공통 · 인상·동결·인하", "결정이 공개된 날부터(다음 정기 회의일은 미리 공개)"],
];

/** AI src/features/build.py FEATURES(12개) + LEVEL(4개)와 같은 순서·의미. */
const FEATURE_GROUPS: { group: string; source: string; items: string[] }[] = [
  {
    group: "가격·거래량 4",
    source: "종목 값",
    items: ["일간 로그수익률", "최근 20일 실현변동성(연율)", "1년 고점 대비 낙폭", "평소 대비 거래량(로그 거래량 − 20일 평균)"],
  },
  { group: "공포지수 2", source: "미국 VIX", items: ["log VIX", "VIX ÷ VIX3M(1 이상이면 단기 불안이 큼)"] },
  { group: "금리·물가 4", source: "미국 공통", items: ["2년 금리", "장단기 금리차", "2년 금리 5일 변화", "CPI 전년 대비"] },
  { group: "통화정책 2", source: "미국 공통", items: ["다음 정기 FOMC까지 일수", "최근 FOMC 결정"] },
  {
    group: "장기 수준 4",
    source: "CNN 전용",
    items: ["실현변동성 수준(종목 값)", "VIX 수준", "2년 금리 수준", "CPI 수준"],
  },
];

/** 19-1 데이터 수집과 전처리. */
export default function DataPipeline() {
  return (
    <MethodSection
      n={1}
      title="데이터 수집과 전처리"
      lead="종목별 가격과 미국 공통 지표를 '그날 장 마감 때 알 수 있었던 값'만 모아, 기준일까지 20거래일의 입력 창으로 만듭니다."
    >
      <div className="portal-rules">
        <article>
          <h3>수집하는 데이터</h3>
          <div className="table-scroll">
            <table className="portal-table wrap-table">
              <caption>분석에 쓰는 자료와 반영 시점</caption>
              <thead>
                <tr>
                  <th scope="col">자료</th>
                  <th scope="col">범위 · 쓰임</th>
                  <th scope="col">반영 시점</th>
                </tr>
              </thead>
              <tbody>
                {SOURCES.map(([name, scope, when]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{scope}</td>
                    <td>{when}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            가격은 분할·배당을 반영한 수정주가(yfinance)입니다. 지표마다 실제 관측일을 함께 저장해, 마지막 거래일처럼 그날 값이 아직
            게시되지 않은 경우 화면에 관측일을 표시합니다.
          </p>
        </article>
        <article>
          <h3>입력 특징 · 기본 12개 + 장기 수준 4개 = 16개</h3>
          <dl className="portal-facts stacked feature-groups" data-testid="method-features">
            {FEATURE_GROUPS.map((g) => (
              <dd key={g.group}>
                <span>
                  {g.group} <small>· {g.source}</small>
                </span>
                <b>{g.items.join(" · ")}</b>
              </dd>
            ))}
          </dl>
          <p>
            <b>정규화</b> 기본 특징은 그날까지 과거 252거래일(최소 60일)의 평균·표준편차로 z-score를 만들고 ±5에서 자릅니다(FOMC까지
            일수는 0~60일을 −1~1로 바꾸고, 결정은 그대로). 장기 수준 4개는 데이터 시작부터 그날까지(expanding, 최소 504거래일) 기준의
            z-score입니다. 어느 쪽도 미래 값은 쓰지 않습니다. 기준이 종목 자신의 과거라 가격 수준·거래량 규모가 달라도 같은 뜻으로
            비교됩니다.
          </p>
          <p>
            <b>분석 구간</b> 기준일(D0)을 포함한 직전 20거래일 → CNN 입력은 [20일 × 16개], B2는 그중 기본 12개만 씁니다. 새 데이터는
            신뢰성 검증을 통과해야 반영됩니다(9절).
          </p>
        </article>
      </div>
    </MethodSection>
  );
}
