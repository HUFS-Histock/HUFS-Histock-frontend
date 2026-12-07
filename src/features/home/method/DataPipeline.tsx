import { MethodSection } from "./MethodSection";

/** AI src/collect·src/features/align.py: 자료별 출처와 '그날 장 마감 때 알 수 있었던 값' 규칙. */
const SOURCES: [string, string, string][] = [
  ["종목 일봉 OHLCV", "종목별 · 분할·배당 수정주가", "그날 종가"],
  ["VIX·VIX3M · 국채 2년·10년", "미국 공통", "그날까지 관측된 최근 값"],
  ["종목 변동성지수 (VXN 등)", "그 종목의 위험 추정(HAR-X) 입력", "그날까지 관측된 최근 값"],
  ["CPI (ALFRED 최초 발표값)", "미국 공통 · 전년 대비", "발표일부터, 나중 수정값은 쓰지 않음"],
  ["FOMC 일정·결정", "미국 공통", "결정이 공개된 날부터"],
];

/** AI src/features/build.py FEATURES(12개) + LEVEL(4개)와 같은 순서·의미. */
const FEATURE_GROUPS: { group: string; source: string; items: string[] }[] = [
  { group: "가격·거래량 4", source: "종목 값", items: ["일간 수익률", "20일 실현변동성", "1년 고점 대비 낙폭", "평소 대비 거래량"] },
  { group: "공포지수 2", source: "미국 VIX", items: ["log VIX", "VIX ÷ VIX3M"] },
  { group: "금리·물가 4", source: "미국 공통", items: ["2년 금리", "장단기 금리차", "2년 금리 5일 변화", "CPI 전년 대비"] },
  { group: "통화정책 2", source: "미국 공통", items: ["다음 FOMC까지 일수", "최근 FOMC 결정"] },
  { group: "장기 수준 4", source: "CNN 전용", items: ["실현변동성(종목 값)", "VIX", "2년 금리", "CPI"] },
];

/** 1절 데이터 수집 및 전처리: 자료와 반영 시점, 16개 입력 특징, 데이터 검증. */
export default function DataPipeline() {
  return (
    <MethodSection
      n={1}
      title="데이터 수집 및 전처리"
      lead="주가·거래량과 시장 변동성·금리·물가·통화정책 지표를 ‘그날 장 마감 때 알 수 있었던 값’으로만 모아, 기준일까지 20거래일 × 16개 특징으로 시장의 상태를 나타냅니다."
    >
      <div className="portal-rules">
        <article>
          <h3>자료와 반영 시점</h3>
          <div className="table-scroll">
            <table className="portal-table wrap-table">
              <caption>분석에 쓰는 자료와 반영 시점</caption>
              <thead>
                <tr>
                  <th scope="col">자료</th>
                  <th scope="col">범위</th>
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
            새 데이터는 결측·미래 값·날짜 역행 등의 검사를 통과해야 반영되고, 실패하면 마지막 정상 데이터로 분석합니다. 종목마다 따로
            관리합니다.
          </p>
        </article>
        <article>
          <h3>입력 특징 16개</h3>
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
            각 특징은 그날까지의 과거 값만으로 표준화(z-score)해, 가격 규모가 다른 종목도 같은 기준으로 비교합니다. 통계 요약(B2)은 앞의 12개,
            CNN은 16개를 모두 씁니다.
          </p>
        </article>
      </div>
    </MethodSection>
  );
}
