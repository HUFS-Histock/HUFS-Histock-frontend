import type { Methods } from "../../../lib/api";
import { analysisExample as ex } from "../shared/analysisExample";

const LABELS: Record<string, string> = { hybrid: "하이브리드", e7_cnn: "CNN 패턴", summary: "통계 요약" };

/** 분석 방법 오른쪽 영역: 분석 기준(지원 종목·공통 모델 포함)과 서버가 알려 준 분석 방식(가중치 포함), 데이터 규칙·한계. */
export default function MethodIntro({ methods }: { methods: Methods | null }) {
  return (
    <aside className="portal-aside" aria-label="분석 기준">
      <section aria-labelledby="method-basis">
        <h2 id="method-basis">분석의 기준</h2>
        <dl className="portal-facts">
          <dd>
            <span>지원 종목</span>
            <b>SPY · QQQ</b>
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
            <span>분석 입력</span>
            <b>배당·분할 보정 일별 데이터</b>
          </dd>
          <dd>
            <span>비교 구간</span>
            <b>기준일까지 20거래일</b>
          </dd>
          <dd>
            <span>결과 구간</span>
            <b>이후 20거래일</b>
          </dd>
          <dd>
            <span>표시 사례</span>
            <b>상위 최대 5개 · 위험 통계 최대 10개</b>
          </dd>
          <dd>
            <span>위험 추정</span>
            <b>HAR-X · SPY는 VIX, QQQ는 VXN</b>
          </dd>
          <dd>
            <span>분석 예시</span>
            <b>{ex.label} (지난 예시)</b>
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
      <section aria-labelledby="method-data">
        <h2 id="method-data">데이터와 한계</h2>
        <ul className="portal-list plain">
          <li>VIX·금리는 그날까지 공개된 가장 최근 값, 물가(CPI)는 발표 당시 처음 공개된 값을 발표일부터 반영합니다(운영 AI 기준).</li>
          <li>이후 20거래일 결과가 기준일 전에 끝난 과거 사례만 비교해 미래 정보를 쓰지 않습니다.</li>
          <li>CNN 모델은 2021년까지의 데이터로 학습한 고정 모델입니다. 그 이전 날짜의 결과는 당시의 실시간 예측이 아닙니다.</li>
          <li>QQQ도 같은 CNN을 다시 학습하지 않고 씁니다. 하이브리드가 B2보다 낫다는 우월성은 SPY·QQQ 모두 입증되지 않았습니다.</li>
          <li>개별 주식과 미국 외 시장은 검증하지 않아 지원하지 않습니다.</li>
        </ul>
      </section>
    </aside>
  );
}
