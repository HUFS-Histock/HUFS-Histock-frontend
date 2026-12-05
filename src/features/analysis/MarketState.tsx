import type { Analysis } from "../../lib/api";
import { percent } from "../../lib/format";
import { featureObsDate, observationNote } from "./dataQuality";

/**
 * 질의일의 관측된 시장 상태. 아래 카드의 '이후 20거래일 추정'과 구분되는 과거·현재 값이다.
 * 마지막 거래일에는 VIX가 FRED에 다음 날 게시되어 직전 관측값일 수 있으므로, 그날 종가처럼 쓰지 않고 실제 관측일을 함께 적는다.
 */
export function MarketState({ query }: { query: Analysis["query"] }) {
  // 파서는 항상 null을 채우지만, 이전 형식으로 만든 상태가 남아 있어도 화면이 깨지지 않게 == null로 비교한다.
  if (query.vix == null && query.realized_vol_20d == null) return null;
  const asof = query.inputs_asof ?? null;
  const note = observationNote(asof);
  const vixObs = featureObsDate(asof, "vix");
  return (
    <div className="market-state" role="group" aria-label="현재 시장 상태">
      <span className="market-state-title">
        현재 시장 <small>{note ? `${query.date} 기준 · 일부 지표는 직전 관측값` : `${query.date} 종가 기준 관측값`}</small>
      </span>
      <span className="market-state-item" data-testid="market-vix">
        VIX <b>{query.vix == null ? "미제공" : query.vix.toFixed(1)}</b>
        <small>{vixObs ? `공포지수 · ${vixObs} 관측값` : "공포지수"}</small>
      </span>
      <span className="market-state-item" data-testid="market-rv20">
        최근 20거래일 실현 변동성 <b>{percent(query.realized_vol_20d ?? null)}</b>
        <small>연율화 · 지난 20거래일</small>
      </span>
      {note && (
        <p className={`obs-note ${note.level}`} data-testid="obs-note">
          {note.text}
        </p>
      )}
    </div>
  );
}
