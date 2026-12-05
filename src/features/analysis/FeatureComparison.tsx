import type { Case, InputsAsOf } from "../../lib/api";
import { featureObsDate } from "./dataQuality";
import {
  DIFFERENT_SD,
  SIMILAR_SD,
  diffBarWidth,
  featureHint,
  featureRows,
  featureValue,
  gradeText,
  sigmaText,
} from "./evidence";

type Props = { selected: Case; queryDate: string | undefined; asof?: InputsAsOf | null };

/** 선택한 과거 사례와 현재의 시장 지표 비교(cases[].explain.features). */
export function FeatureComparison({ selected, queryDate, asof = null }: Props) {
  const rows = featureRows(selected);
  if (rows.length === 0)
    return (
      <p className="empty-note" data-testid="feature-empty">
        이 사례의 지표 비교 데이터(explain.features)가 제공되지 않았습니다.
      </p>
    );
  return (
    <div className="feature-comparison" data-testid="feature-comparison">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>지표</th>
              <th>현재 · {queryDate ?? "—"}</th>
              <th>과거 · {selected.date}</th>
              <th>표준화 차이</th>
              <th>판단</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((f) => (
              <tr key={f.key} data-testid="feature-row">
                <td>
                  {f.label}
                  {featureHint(f.key) && <small> {featureHint(f.key)}</small>}
                </td>
                <td data-label="현재">
                  {featureValue(f.key, f.query)}
                  {featureObsDate(asof, f.key) && (
                    <small className="obs-date" data-testid="feature-obs">
                      {" "}
                      {featureObsDate(asof, f.key)} 관측
                    </small>
                  )}
                  {f.key === "cpi" && asof?.cpi.release && (
                    <small className="obs-date">
                      {" "}
                      {asof.cpi.ref_month ? `${asof.cpi.ref_month}분 · ` : ""}
                      {asof.cpi.release} 발표
                    </small>
                  )}
                </td>
                <td data-label={`과거 ${selected.date}`}>
                  {featureValue(f.key, f.case)}
                </td>
                <td className="diff-cell" data-label="표준화 차이">
                  <span>{sigmaText(f.diff_sd)}</span>
                  {f.diff_sd !== null && (
                    <span className="diff-bar" aria-hidden="true">
                      <i style={{ width: `${diffBarWidth(f.diff_sd)}%` }} />
                    </span>
                  )}
                </td>
                <td>
                  {f.grade === null ? (
                    <span className="grade none" data-testid="feature-grade">
                      판단 불가
                    </span>
                  ) : (
                    <span className={`grade ${f.grade}`} data-testid="feature-grade">
                      {gradeText[f.grade]}
                    </span>
                  )}
                  {f.inSummary && (
                    <small className="in-summary">
                      {f.inSummary === "similar" ? "요약: 비슷한 점" : "요약: 다른 점"}
                    </small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="footnote">
        표준화 차이 = |현재 − 과거| ÷ 현재 기준일까지 쌓인 해당 지표의 표준편차(σ).
        지표마다 단위가 달라 원래 값 대신 이 값으로 차이를 비교합니다. 판단 기준은
        AI 설명 규칙과 같습니다: {SIMILAR_SD}σ 미만 비슷, {SIMILAR_SD}~{DIFFERENT_SD}σ
        중간, {DIFFERENT_SD}σ 초과 다름. 막대는 0~3σ 눈금이며, 3σ를 넘으면 끝에
        고정됩니다. 표준편차를 계산할 기록이 부족하면 판단하지 않습니다.
        {asof && " 현재 열의 작은 날짜는 그 지표의 실제 관측일(기준일 값이 아직 게시되지 않아 직전 값을 쓴 경우)과 물가 발표일입니다."}
      </p>
    </div>
  );
}
