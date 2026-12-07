import { Link } from "react-router-dom";
import { percent, tone } from "../../../lib/format";
import { useSecondsLeft } from "../../../lib/useSecondsLeft";
import { DataQualityNotice } from "../../analysis/DataQualityNotice";
import { featureObsDate, observationNote } from "../../analysis/dataQuality";
import { PathChart } from "../shared/PathChart";
import type { TickersState } from "../../ticker/useTickers";
import { tickerNames } from "../shared/supportedTickers";
import type { LatestAnalysis } from "../shared/useLatestAnalysis";

type Props = { latest: LatestAnalysis & { retry: () => void }; href: string; tickers: TickersState };

/**
 * 홈 메인 영역: 연결된 AI 서버의 최신 정상 분석 결과(분석 화면과 같은 결과)로 현재 구간과 과거 1위 구간을 비교한다.
 * 홈의 분석 종목은 기본 종목 SPY다(지원 종목은 서버 목록, 나머지는 아래 '종목별 분석'에서 분석 화면으로 연다).
 * 가격·실시간 시세는 없다. 현재 구간의 이후 20거래일은 아직 관측되지 않았으면 '관측 중'으로 두고 추정값과 섞지 않는다.
 */
export default function MarketOverview({ latest, href, tickers }: Props) {
  const { status, health, result } = latest;
  const wait = useSecondsLeft(status === "error" ? latest.retryUntil : null);
  const top = result?.cases[0] ?? null;
  const current = result?.query.path ?? null;
  const currentReturn = current?.at(-1) ?? null;
  const pastPath = top?.path ?? null;
  const pastReturn = pastPath?.at(-1) ?? null;
  const risk = result?.risk ?? null;
  const crashGap =
    risk?.crash_prob != null && risk.crash_prob_base_rate != null ? (risk.crash_prob - risk.crash_prob_base_rate) * 100 : null;
  const date = result?.query.date;
  const asof = result?.query.inputs_asof ?? null;
  const note = observationNote(asof);
  const vixObs = featureObsDate(asof, "vix");
  const actual = result?.actual ?? null;
  const pending = "관측 중";
  return (
    <section className="portal-overview" aria-labelledby="overview-title" aria-busy={status === "loading"}>
      <ul className="portal-status" aria-label="데이터 기준">
        <li>
          분석 대상 <b>SPY</b> 미국 ETF <span className="portal-tag">홈 기본</span>
        </li>
        <li data-testid="home-supported">
          지원 종목 <b>{tickers.list ? tickerNames(tickers.list) : tickers.status === "error" ? "SPY (목록 확인 불가)" : "확인 중"}</b>
        </li>
        <li data-testid="home-analysis-date">
          최신 분석 <span className="portal-tag live">서버</span>{" "}
          {date ? `${date} 기준 · 실시간 시세 아님` : status === "error" ? "불러오지 못함" : "불러오는 중"}
        </li>
        <li>
          서비스 데이터 <span className="portal-tag live">서버</span>{" "}
          <span data-testid="home-data-date">
            {health ? `${health.date_end}까지 분석 가능` : status === "error" ? "확인할 수 없음" : "확인 중"}
          </span>
        </li>
      </ul>
      <DataQualityNotice health={health} />
      {note && (
        <p className={`obs-note ${note.level}`} data-testid="home-obs-note">
          {note.text}
        </p>
      )}
      <div className="portal-box">
        {status === "error" && (
          <div role="alert" className="error portal-error" data-testid="home-error">
            <p>최신 분석을 불러오지 못했습니다. {latest.error}</p>
            {/* 대기 중에도 포커스는 유지되도록 disabled 대신 aria-disabled를 쓴다. */}
            <button
              aria-disabled={wait > 0 || undefined}
              onClick={() => {
                if (wait === 0) latest.retry();
              }}
            >
              {wait > 0 ? `다시 시도 (${wait}초 후)` : "다시 시도"}
            </button>
          </div>
        )}
        <ul className="portal-cards" aria-label={date ? `최신 분석 요약 · ${date} 기준` : "최신 분석 요약"} data-testid="home-cards">
          <li className="is-focus">
            <span>현재 20거래일</span>
            <strong className={tone(currentReturn)} data-testid="home-current-return">{percent(currentReturn, true)}</strong>
            <small>누적 수익률 · {date ?? "—"}</small>
          </li>
          <li>
            <span>가장 닮은 과거</span>
            <strong data-testid="home-top-date">{top?.date ?? "—"}</strong>
            <small>유사도 {top ? top.similarity.toFixed(3) : "—"}</small>
          </li>
          <li>
            <span>변동성 추정</span>
            <strong data-testid="home-volatility">{risk ? (risk.fwd_vol_20d === null ? "미제공" : percent(risk.fwd_vol_20d)) : "—"}</strong>
            <small>연율화 · 이후 20거래일 · {risk?.fwd_vol_model ?? "HAR-X"}</small>
          </li>
          <li>
            <span>급락 추정 확률</span>
            <strong data-testid="home-crash">{percent(risk?.crash_prob ?? null)}</strong>
            <small className={tone(crashGap)}>
              {crashGap === null
                ? `과거 평균 ${percent(risk?.crash_prob_base_rate ?? null)}`
                : `과거 평균 ${percent(risk!.crash_prob_base_rate)} 대비 ${crashGap > 0 ? "▲" : "▼"}${Math.abs(crashGap).toFixed(1)}%p`}
            </small>
          </li>
          <li>
            <span>수익률 중앙값</span>
            <strong className={tone(risk?.fwd_return_20d_quantiles.p50 ?? null)} data-testid="home-return-median">
              {percent(risk?.fwd_return_20d_quantiles.p50 ?? null, true)}
            </strong>
            <small>
              10~90백분위 {percent(risk?.fwd_return_20d_quantiles.p10 ?? null, true)} ~{" "}
              {percent(risk?.fwd_return_20d_quantiles.p90 ?? null, true)}
            </small>
          </li>
        </ul>
        <div className="portal-chart-area">
          <div className="portal-chart">
            <div className="portal-chart-head">
              <h1 id="overview-title">
                <Link to={href}>
                  SPY 20거래일 흐름 <span aria-hidden="true">›</span>
                </Link>
              </h1>
              <p className="portal-legend">
                <span className="current">현재 · {date ?? "—"}</span>
                {top && pastPath && <span className="past">과거 1위 · {top.date}</span>}
              </p>
            </div>
            {current ? (
              <PathChart
                current={current}
                past={pastPath ?? undefined}
                label={
                  `시작값 100 기준 20거래일 흐름. 현재(${date}) ${percent(currentReturn, true)}` +
                  (top && pastPath ? `, 과거 1위(${top.date}) ${percent(pastReturn, true)}.` : ".")
                }
              />
            ) : (
              <div className="path-chart path-chart-empty" data-testid="home-chart-empty">
                {status === "loading" ? (
                  <span role="status" className="loading">
                    <span className="spinner" />
                    과거의 비슷한 시장을 찾고 있어요.
                  </span>
                ) : status === "error" ? (
                  "최신 분석을 불러오지 못해 흐름을 표시할 수 없습니다."
                ) : (
                  "이 분석에는 20거래일 흐름 정보가 없습니다."
                )}
              </div>
            )}
            <p className="portal-chart-note">시작 종가 = 100 · 상대 거래일 정렬 · 분석 화면의 Top 5 겹쳐 보기와 같은 방식</p>
          </div>
          <div className="portal-compare">
            <h2>비교 현황</h2>
            <table data-testid="home-compare">
              <thead>
                <tr>
                  <th scope="col">구분</th>
                  <th scope="col">현재</th>
                  <th scope="col">과거 1위</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">기준일</th>
                  <td>{date ?? "—"}</td>
                  <td>{top?.date ?? "—"}</td>
                </tr>
                <tr>
                  <th scope="row">20거래일 누적</th>
                  <td className={tone(currentReturn)}>{percent(currentReturn, true)}</td>
                  <td className={tone(pastReturn)}>{percent(pastReturn, true)}</td>
                </tr>
                <tr>
                  <th scope="row">VIX</th>
                  <td data-testid="home-vix">
                    {result?.query.vix == null ? "—" : result.query.vix.toFixed(1)}
                    {vixObs && <small className="obs-date"> {vixObs} 관측</small>}
                  </td>
                  <td>{top?.vix == null ? "—" : top.vix.toFixed(1)}</td>
                </tr>
                <tr>
                  <th scope="row">이후 20거래일</th>
                  <td className={actual ? tone(actual.fwd_return_20d) : result ? "pending" : ""} data-testid="home-forward-return">
                    {result ? (actual ? percent(actual.fwd_return_20d, true) : pending) : "—"}
                  </td>
                  <td className={tone(top?.fwd_return_20d ?? null)}>{percent(top?.fwd_return_20d ?? null, true)}</td>
                </tr>
                <tr>
                  <th scope="row">최대낙폭</th>
                  <td className={actual ? tone(actual.fwd_max_drawdown_20d) : result ? "pending" : ""} data-testid="home-forward-mdd">
                    {result ? (actual ? percent(actual.fwd_max_drawdown_20d) : pending) : "—"}
                  </td>
                  <td className={tone(top?.fwd_max_drawdown_20d ?? null)}>{percent(top?.fwd_max_drawdown_20d ?? null)}</td>
                </tr>
              </tbody>
            </table>
            <p className="portal-compare-note" data-testid="home-compare-note">
              {result
                ? actual
                  ? "현재의 이후 20거래일은 기준일 이후 실제 관측값입니다."
                  : "현재의 이후 20거래일은 아직 관측되지 않았습니다(미확정). 카드의 변동성·급락 확률·수익률은 추정입니다."
                : "최신 분석을 불러오면 현재와 과거 1위를 비교합니다."}
              {top && ` 과거 1위는 실제 결과이며, 유사도 ${top.similarity.toFixed(3)}는 닮은 정도이지 상승 확률이 아닙니다.`}
            </p>
            <Link className="portal-button primary" to={href} data-testid="home-open-service">
              상세 분석 열기
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
