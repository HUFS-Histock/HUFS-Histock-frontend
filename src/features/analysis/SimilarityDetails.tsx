import { useState } from "react";
import type { Analysis } from "../../lib/api";
import { methodLabel } from "./methods";
import {
  methodExplanation,
  roleText,
  scoreText,
  similarityParts,
} from "./evidence";
import { ScoreBar } from "./ScoreBar";

/** Top 5 표 아래의 펼침 영역: 사례별 최종·통계 요약(B2)·CNN 패턴(E7) 점수. */
export function SimilarityDetails({ result }: { result: Analysis }) {
  // 닫혀 있을 때는 내용을 그리지 않는다(기본 화면의 DOM·표 행 수를 그대로 유지).
  const [open, setOpen] = useState(false);
  if (result.cases.length === 0) return null;
  return (
    <details
      className="similarity-details"
      data-testid="similarity-details"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        유사도 점수 구성 보기 <small>통계 요약(B2) · CNN 패턴(E7)</small>
      </summary>
      {open && <ScoreTable result={result} />}
    </details>
  );
}

function ScoreTable({ result }: { result: Analysis }) {
  const roles = similarityParts(result.method, result.cases[0]);
  const provided = result.cases.some(
    (c) => c.similarity_stats !== null || c.similarity_pattern !== null,
  );
  return (
    <>
      <p>
        {methodExplanation(result.method)}{" "}
        <small>
          분석 방식 {methodLabel(result.method)} · 서버 설명: {result.method_desc}
        </small>
      </p>
      {provided ? (
        <div className="table-scroll">
          <table className="score-table">
            <thead>
              <tr>
                <th>순위 · 기준일</th>
                <th>최종 유사도</th>
                <th>통계 요약 B2 · {roleText[roles.statsRole]}</th>
                <th>CNN 패턴 E7 · {roleText[roles.patternRole]}</th>
              </tr>
            </thead>
            <tbody>
              {result.cases.map((c, i) => {
                const p = similarityParts(result.method, c);
                return (
                  <tr key={c.date}>
                    <td>
                      {i + 1}위 · {c.date}
                    </td>
                    <td data-label="최종">
                      <b>{scoreText(p.final)}</b>
                    </td>
                    <td
                      className={`score-cell ${p.statsRole}`}
                      data-label={`B2 · ${roleText[p.statsRole]}`}
                    >
                      <span data-testid="score-stats">{scoreText(p.stats)}</span>
                      <ScoreBar value={p.stats} />
                    </td>
                    <td
                      className={`score-cell ${p.patternRole}`}
                      data-label={`E7 · ${roleText[p.patternRole]}`}
                    >
                      <span data-testid="score-pattern">{scoreText(p.pattern)}</span>
                      <ScoreBar value={p.pattern} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-note">이번 응답에는 구성 점수가 제공되지 않았습니다.</p>
      )}
      <p className="footnote">
        코사인 유사도는 −1~1 범위의 점수이며 확률이나 백분율이 아닙니다. 막대는
        가운데가 0이고 오른쪽이 양수, 왼쪽이 음수입니다. 음수는 패턴의 방향이
        반대에 가깝다는 뜻입니다.
      </p>
    </>
  );
}
