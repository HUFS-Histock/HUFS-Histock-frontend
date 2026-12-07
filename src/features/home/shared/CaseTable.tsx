import { percent, tone } from "../../../lib/format";
import { analysisExample } from "./analysisExample";

export type CaseRow = { date: string; similarity: number; returnRate: number | null; maxDrawdown: number | null };

type Props = { limit?: number; caption: string; rows?: CaseRow[] };

/** 분석 화면 Top 5 표와 같은 형식의 사례 표. rows가 없으면 실제 응답에서 옮긴 예시(분석 방법 화면)를 쓴다. */
export function CaseTable({ limit, caption, rows }: Props) {
  const cases = (rows ?? analysisExample.cases).slice(0, limit ?? (rows ?? analysisExample.cases).length);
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
