import type { Analysis, Case } from "../../lib/api";
import { percent } from "../../lib/format";
import { methodLabel } from "./methods";
import { roleText, scoreText, similarityParts } from "./evidence";
import { ScoreBar } from "./ScoreBar";
import { FeatureComparison } from "./FeatureComparison";

type Props = { selected: Case; result: Analysis | null; queryDate: string | undefined };

/** 분할 비교에서 선택한 사례의 검색 근거: 유사도 구성, 당시 시장, 지표 비교. */
export function CaseEvidence({ selected, result, queryDate }: Props) {
  const parts = similarityParts(result?.method ?? "", selected);
  const scoreRows = [
    ["최종 유사도", parts.final, null],
    ["통계 요약 (B2)", parts.stats, parts.statsRole],
    ["CNN 패턴 (E7)", parts.pattern, parts.patternRole],
  ] as const;
  return (
    <section className="case-evidence" aria-label="선택한 사례의 검색 근거">
      <h3>
        검색 근거 <small>{result ? methodLabel(result.method) : ""}</small>
      </h3>
      <div className="evidence-scores" data-testid="selected-scores">
        {scoreRows.map(([label, value, role]) => (
          <div key={label}>
            <span>
              {label}
              {role && <small> · {roleText[role]}</small>}
            </span>
            <b>{scoreText(value)}</b>
            <ScoreBar value={value} />
          </div>
        ))}
      </div>
      {(selected.vix != null || selected.realized_vol_20d != null) && (
        <p className="evidence-market">
          당시 시장({selected.date}): VIX{" "}
          {selected.vix == null ? "미제공" : selected.vix.toFixed(1)} · 최근
          20거래일 실현 변동성 {percent(selected.realized_vol_20d ?? null)}(연율화)
          {result && result.query.vix != null && (
            <>
              {" "}
              / 현재: VIX {result.query.vix.toFixed(1)} ·{" "}
              {percent(result.query.realized_vol_20d ?? null)}
            </>
          )}
        </p>
      )}
      <h4>현재와 과거의 시장 지표 비교</h4>
      {result?.risk.harx_vol_index && result.risk.harx_vol_index.key !== "vix" && (
        <p className="footnote" data-testid="vol-index-note">
          유사 사례 검색(CNN·통계 요약)과 아래 지표 비교의 VIX는 모든 종목에 공통인 미국 VIX입니다. 이후 20거래일 변동성·급락 위험(HAR-X)은{" "}
          {result.risk.harx_vol_index.label}를 입력으로 추정합니다.
        </p>
      )}
      <FeatureComparison selected={selected} queryDate={queryDate} asof={result?.query.inputs_asof} />
    </section>
  );
}
