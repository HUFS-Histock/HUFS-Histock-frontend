import { Link } from "react-router-dom";
import type { Health } from "../../../lib/api";
import { percent, tone } from "../../../lib/format";
import { analysisExample as ex } from "../shared/analysisExample";
import { PathChart } from "../shared/PathChart";

type Props = { health: Health | null; failed: boolean };

const iso = (dotted: string) => dotted.replaceAll(".", "-");

/** 홈 메인 영역: 실제 분석 응답에서 옮긴 예시로 현재 구간과 과거 1위 구간을 비교한다(가격·실시간 값 없음). */
export default function MarketOverview({ health, failed }: Props) {
  const top = ex.cases[0];
  const current = ex.cumulativeReturns.at(-1)!;
  const past = ex.topCasePath.at(-1)!;
  const crashGap = (ex.crashProbability - ex.crashBaseRate) * 100;
  return (
    <section className="portal-overview" aria-labelledby="overview-title">
      <ul className="portal-status" aria-label="데이터 기준">
        <li>
          분석 대상 <b>SPY</b> 미국 ETF
        </li>
        <li>
          분석 예시 <span className="portal-tag">예시</span> {ex.date} 기준 · 실시간 시세 아님
        </li>
        <li>
          서비스 데이터 <span className="portal-tag live">서버</span>{" "}
          <span data-testid="home-data-date">{health ? `${health.date_end}까지 분석 가능` : failed ? "확인할 수 없음" : "확인 중"}</span>
        </li>
      </ul>
      <div className="portal-box">
        <ul className="portal-cards" aria-label={`분석 예시 요약 · ${ex.date} 기준`}>
          <li className="is-focus">
            <span>현재 20거래일</span>
            <strong className={tone(current)}>{percent(current, true)}</strong>
            <small>누적 수익률 · {ex.date}</small>
          </li>
          <li>
            <span>가장 닮은 과거</span>
            <strong>{top.date}</strong>
            <small>유사도 {top.similarity.toFixed(3)}</small>
          </li>
          <li>
            <span>변동성 추정</span>
            <strong>{percent(ex.volatility)}</strong>
            <small>연율화 · HAR-X</small>
          </li>
          <li>
            <span>급락 추정 확률</span>
            <strong>{percent(ex.crashProbability)}</strong>
            <small className={tone(crashGap)}>
              과거 평균 {percent(ex.crashBaseRate)} 대비 {crashGap > 0 ? "▲" : "▼"}
              {Math.abs(crashGap).toFixed(1)}%p
            </small>
          </li>
          <li>
            <span>수익률 중앙값</span>
            <strong className={tone(ex.returnQuantiles.p50)}>{percent(ex.returnQuantiles.p50, true)}</strong>
            <small>
              10~90백분위 {percent(ex.returnQuantiles.p10, true)} ~ {percent(ex.returnQuantiles.p90, true)}
            </small>
          </li>
        </ul>
        <div className="portal-chart-area">
          <div className="portal-chart">
            <div className="portal-chart-head">
              <h1 id="overview-title">
                <Link to="/service">
                  SPY 20거래일 흐름 <span aria-hidden="true">›</span>
                </Link>
              </h1>
              <p className="portal-legend">
                <span className="current">현재 · {ex.date}</span>
                <span className="past">과거 1위 · {iso(top.date)}</span>
              </p>
            </div>
            <PathChart
              current={ex.cumulativeReturns}
              past={ex.topCasePath}
              label={`시작값 100 기준 20거래일 흐름 예시. 현재(${ex.date}) ${percent(current, true)}, 과거 1위(${iso(top.date)}) ${percent(past, true)}.`}
            />
            <p className="portal-chart-note">시작 종가 = 100 · 상대 거래일 정렬 · 분석 화면의 Top 5 겹쳐 보기와 같은 방식</p>
          </div>
          <div className="portal-compare">
            <h2>비교 현황</h2>
            <table>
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
                  <td>{ex.date}</td>
                  <td>{iso(top.date)}</td>
                </tr>
                <tr>
                  <th scope="row">20거래일 누적</th>
                  <td className={tone(current)}>{percent(current, true)}</td>
                  <td className={tone(past)}>{percent(past, true)}</td>
                </tr>
                <tr>
                  <th scope="row">VIX</th>
                  <td>{ex.market.vix.toFixed(1)}</td>
                  <td>{ex.topCaseVix.toFixed(1)}</td>
                </tr>
                <tr>
                  <th scope="row">이후 20거래일</th>
                  <td className={tone(ex.actual.returnRate)}>{percent(ex.actual.returnRate, true)}</td>
                  <td className={tone(top.returnRate)}>{percent(top.returnRate, true)}</td>
                </tr>
                <tr>
                  <th scope="row">최대낙폭</th>
                  <td className="down">{percent(ex.actual.maxDrawdown)}</td>
                  <td className="down">{percent(top.maxDrawdown)}</td>
                </tr>
              </tbody>
            </table>
            <p className="portal-compare-note">
              현재의 이후 20거래일은 기준일 이후 실제 관측값입니다. 유사도 {top.similarity.toFixed(3)}는 닮은 정도이며 상승 확률이 아닙니다.
            </p>
            <Link className="portal-button primary" to="/service">
              상세 분석 열기
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
