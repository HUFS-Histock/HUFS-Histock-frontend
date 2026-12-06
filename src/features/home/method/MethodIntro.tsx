import type { Methods } from "../../../lib/api";
import type { TickerList } from "../../../lib/tickers";
import { analysisExample as ex } from "../shared/analysisExample";
import { tickerRows } from "../shared/supportedTickers";

const LABELS: Record<string, string> = { hybrid: "하이브리드", e7_cnn: "CNN 패턴", summary: "통계 요약" };

/** 분석 방법 오른쪽 영역: 분석 기준(지원 종목·공통 모델 포함)과 서버가 알려 준 분석 방식. 한계는 본문 5절에 둔다. */
export default function MethodIntro({ methods, list }: { methods: Methods | null; list: TickerList | null }) {
  const rows = tickerRows(list);
  return (
    <aside className="portal-aside" aria-label="분석 기준">
      <section aria-labelledby="method-basis">
        <h2 id="method-basis">분석의 기준</h2>
        <dl className="portal-facts">
          <dd>
            <span>지원 종목</span>
            <b>{rows.map((t) => t.ticker).join(" · ")}</b>
          </dd>
          <dd>
            <span>공통 모델</span>
            <b>E7 CNN seed 3개 (SPY 2008~2021 학습)</b>
          </dd>
          <dd>
            <span>검색 범위</span>
            <b>같은 종목의 과거만</b>
          </dd>
          <dd>
            <span>비교 · 결과 구간</span>
            <b>기준일까지 20거래일 · 이후 20거래일</b>
          </dd>
          <dd>
            <span>표시 사례</span>
            <b>상위 최대 5개 · 위험 통계 최대 10개</b>
          </dd>
          <dd>
            <span>위험 추정</span>
            <b>HAR-X · {rows.map((t) => `${t.ticker} ${t.harx}`).join(", ")}</b>
          </dd>
        </dl>
      </section>
      <section aria-labelledby="method-kinds">
        <h2 id="method-kinds">분석 방식</h2>
        <dl className="portal-facts stacked" data-testid="method-kinds">
          {(methods
            ? Object.entries(methods.methods)
            : [["hybrid", ex.methodDesc], ["e7_cnn", "E7 CNN 임베딩만 (seed 3개 평균)"], ["summary", "B2 통계 요약만 (딥러닝 없음)"]]
          ).map(([key, desc]) => (
            <dd key={key}>
              <span>{LABELS[key] ?? key}</span>
              <b>{desc}</b>
            </dd>
          ))}
        </dl>
        <p className="portal-aside-note">{methods ? "AI 서버가 알려 준 현재 설정입니다." : `서버 정보를 받지 못해 ${ex.retrieved} 운영 설정을 표시합니다.`}</p>
      </section>
    </aside>
  );
}
