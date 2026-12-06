import { AfterWindowDiagram } from "../shared/AfterWindowDiagram";
import { MethodSection } from "./MethodSection";

/** 19-7 이후 20거래일 비교(AI path_after: 표시 전용, D0 제외, 실제 거래일만, D0 종가 대비). */
export default function AfterWindow() {
  return (
    <MethodSection
      n={7}
      title="이후 20거래일 비교"
      lead="과거 사례는 기준일 뒤 20거래일의 실제 결과가 이미 있습니다. 현재와 닮았던 과거가 그 뒤 어떻게 움직였는지 확인하는 용도이며, 현재의 앞날을 예측한 값이 아닙니다."
    >
      <AfterWindowDiagram />
      <div className="portal-rules">
        <article>
          <h3>구간의 뜻</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>분석 구간 D-19 ~ D0</span>
              <b>유사도 계산에 쓰는 20거래일(기준일 포함)</b>
            </dd>
            <dd>
              <span>관찰 구간 D+1 ~ D+20</span>
              <b>기준일 다음 실제 거래일부터 20거래일. D0 종가를 0%로 둔 누적 수익률로 그립니다.</b>
            </dd>
            <dd>
              <span>현재 기준일</span>
              <b>지난 기준일이면 관측된 날까지만 잇고, 최신 기준일이면 ‘관측 전’으로 비워 둡니다. 값을 만들어 채우지 않습니다.</b>
            </dd>
          </dl>
        </article>
        <article>
          <h3>계산과 표시 규칙</h3>
          <ul className="method-bullets">
            <li>
              이후 흐름 값은 화면 표시 전용이며 유사도·순위·위험 계산에 쓰지 않습니다. 거래일은 실제 거래 기록에서 가져오고 달력 날짜로 만들지
              않습니다.
            </li>
            <li>
              20거래일 수익률은 D+20 종가 ÷ D0 종가 − 1, 최대낙폭은 D0~D+20 종가에서 그때까지의 최고점 대비 가장 큰 하락입니다. 실현변동성은
              D+1~D+20 일간 로그수익률의 표준편차를 연율화한 값입니다.
            </li>
            <li>
              끝까지 관측된 흐름의 마지막 값·최대낙폭이 같은 응답의 20거래일 결과와 맞을 때만 선으로 그립니다. 시세 캔들은 거래일·수익률이
              0.1%p 안에서 맞을 때만 그리고, 어긋나면 대체 표시와 안내로 바꿉니다.
            </li>
            <li>
              Top 5 이후 흐름의 범위·중앙값은 과거 사례 결과를 요약한 것이며 예측 범위나 신뢰구간이 아닙니다. 표시 사례(5개)와 위험 통계
              이웃(최대 10개)은 다를 수 있습니다.
            </li>
          </ul>
        </article>
      </div>
    </MethodSection>
  );
}
