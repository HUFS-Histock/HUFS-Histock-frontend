import type { Analysis } from "../../lib/api";
import { percent } from "../../lib/format";
import { HARX_HISTORY_NOTE, crashBasis } from "./evidence";

/**
 * 급락 확률 카드의 산출 근거. 최종값은 서버 값 그대로이며 프론트에서 다시 계산하지 않는다.
 * 급락 기준은 AI config features.crash_mdd(모든 종목 공통 이후 20거래일 최대낙폭 5%)와 같다.
 */
export function CrashBasis({ risk }: { risk: Analysis["risk"] }) {
  const b = crashBasis(risk);
  // HAR-X 변동성지수 입력이 VIX가 아니면(QQQ·NVDA = VXN) 이름을 밝힌다.
  const harxIndex = risk.harx_vol_index && risk.harx_vol_index.key !== "vix" ? risk.harx_vol_index.label : null;
  return (
    <details className="basis" data-testid="crash-basis">
      <summary>산출 근거 보기</summary>
      <dl>
        <div>
          <dt>급락 기준</dt>
          <dd data-testid="crash-definition">이후 20거래일 최대낙폭 5% 이상</dd>
        </div>
        <div>
          <dt>적용 구성</dt>
          <dd data-testid="crash-model">
            {b.mode === "cases-only"
              ? "유사 사례 추정만 사용"
              : b.mode === "unknown"
                ? "미제공"
                : (b.model ?? "결합 방식 미제공")}
          </dd>
        </div>
        <div>
          <dt>HAR-X 모델 추정{harxIndex && <small> · {harxIndex} 입력</small>}</dt>
          <dd data-testid="crash-harx">
            {b.harx === null ? "미제공" : percent(b.harx)}
          </dd>
        </div>
        <div>
          <dt>유사 사례 추정</dt>
          <dd data-testid="crash-cases">
            {b.cases === null ? "미제공" : percent(b.cases)}
            <small>이웃 {risk.n_neighbors}개</small>
          </dd>
        </div>
        <div>
          <dt>최종 급락 추정</dt>
          <dd>{percent(b.final)}</dd>
        </div>
      </dl>
      {b.mode === "combined" && (
        <p>
          적용 구성의 숫자는 두 추정을 합치는 <b>결합 비중</b>이며 확률이
          아닙니다. 최종 확률은 AI 서버가 계산해 보낸 값입니다. 유사 사례
          추정은 이웃 사례의 급락 비율을 과거 평균 쪽으로 보정한 값입니다.
        </p>
      )}
      {b.mode === "cases-only" && (
        <p data-testid="crash-cases-only">
          {HARX_HISTORY_NOTE} 최종 확률은 유사 사례 추정입니다.
          {b.model && <> 기본 결합 방식({b.model})은 이번 결과에 적용되지 않았습니다.</>}
        </p>
      )}
      {b.mode === "unknown" && <p>구성 요소 값이 제공되지 않았습니다.</p>}
    </details>
  );
}
