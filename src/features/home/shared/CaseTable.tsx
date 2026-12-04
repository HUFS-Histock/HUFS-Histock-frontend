import { percent, tone } from "../../../lib/format";
import { analysisExample } from "./analysisExample";

type Props = { limit?: number; caption: string };

/** 분석 화면 Top 5 표와 같은 형식의 예시 사례 표(실제 응답에서 옮긴 값). */
export function CaseTable({ limit = analysisExample.cases.length, caption }: Props) {
  const cases = analysisExample.cases.slice(0, limit);
  return (
    <div className="table-scroll">
      <table className="portal-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">순위</th>
            <th scope="col">기준일</th>
            <th scope="col">유사도 점수</th>
            <th scope="col">이후 20거래일 수익률</th>
            <th scope="col">최대낙폭</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c, i) => (
            <tr key={c.date}>
              <td>{i + 1}</td>
              <th scope="row">{c.date}</th>
              <td>{c.similarity.toFixed(3)}</td>
              <td className={tone(c.returnRate)}>{percent(c.returnRate, true)}</td>
              <td className="down">{percent(c.maxDrawdown)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
