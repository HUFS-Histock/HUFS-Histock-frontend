import { AfterWindowDiagram } from "../shared/AfterWindowDiagram";
import { MethodSection } from "./MethodSection";

/** 5절 과거 유사 시장 이후 흐름: 닮은 과거 사례가 기준일 뒤 20거래일 동안 실제로 움직인 흐름을 비교하는 기능(path_after, 표시 전용). */
export default function AfterFlow() {
  return (
    <MethodSection
      n={5}
      title="과거 유사 시장 이후 흐름"
      lead="닮은 과거 사례들이 기준일 뒤 20거래일 동안 실제로 어떻게 움직였는지 나란히 보여 줘, 같은 출발점에서도 흐름이 여러 갈래였음을 참고할 수 있게 합니다."
    >
      <AfterWindowDiagram />
      <ul className="method-bullets">
        <li>과거 사례의 이후 20거래일은 실제 관측값입니다(실제 거래일, 기준일 종가 대비). 현재는 관측된 날까지만 그리고, 최신 기준일은 비워 둡니다.</li>
        <li>사례들의 범위·중앙값은 예측이나 신뢰구간이 아닙니다.</li>
        <li>시세와 분석 결과가 0.1%p 넘게 어긋나면 그 차트는 대체 표시로 바꿉니다.</li>
        <li>과거 사례는 참고 자료이며 미래 수익률을 보장하지 않습니다.</li>
      </ul>
    </MethodSection>
  );
}
