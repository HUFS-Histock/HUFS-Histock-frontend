import { Link } from "react-router-dom";
import type { TickerList } from "../../../lib/tickers";
import { rangeText, TICKER_DATA, tickerRows } from "../shared/supportedTickers";
import { MethodSection } from "./MethodSection";

type Scope = "shared" | "ticker";
/**
 * 분석 흐름 7단계와 그 단계가 모든 종목 공통인지(shared) 종목마다 따로인지(ticker).
 * AI 구조(src/search/shared_encoder.py·engine.py·config.yaml tickers)와 같다: CNN 가중치만 공유, 나머지는 종목별.
 */
const FLOW: { title: string; detail: string; scope: Scope; tag: string; extra?: { title: string; detail: string } }[] = [
  { title: "종목 선택", detail: "지원 목록 안에서만", scope: "ticker", tag: "종목별" },
  {
    title: "종목별 데이터 수집",
    detail: "그 종목의 수정주가·거래량, 종목 변동성지수",
    scope: "ticker",
    tag: "종목별",
    extra: { title: "미국 공통 지표 한 벌", detail: "VIX·VIX3M·금리·ALFRED CPI·FOMC" },
  },
  { title: "공통 특징 추출", detail: "16개 입력의 이름·순서·정규화 규칙이 같음", scope: "shared", tag: "공통 규칙" },
  { title: "공통 CNN", detail: "seed 3개 가중치(SPY 2008~2021 학습)를 한 번 읽어 공유", scope: "shared", tag: "공통 가중치" },
  { title: "종목별 임베딩", detail: "그 종목의 20거래일 창마다 64차원 벡터", scope: "ticker", tag: "종목별" },
  { title: "같은 종목의 과거 사례 검색", detail: "종목끼리 섞지 않음 · 후보 j ≤ i − 20", scope: "ticker", tag: "종목별" },
  { title: "위험 추정", detail: "그 종목 데이터로 맞춘 HAR-X·급락 기준률", scope: "ticker", tag: "종목별" },
];

/** 다음 단계로 가는 화살표 방향(같은 줄이면 아래, 줄이 바뀌면 대각선, 좁은 화면은 모두 아래). 장식이라 CSS로만 그린다. */
function arrow(from: Scope, to: Scope | undefined): "down" | "right" | "left" | undefined {
  if (!to) return undefined;
  if (from === to) return "down";
  return from === "shared" ? "right" : "left";
}

type Props = { list: TickerList | null; status: "loading" | "ok" | "error" };

/** 3절 공통 CNN 기반 다중 종목 구조. */
export default function MultiTicker({ list, status }: Props) {
  const rows = tickerRows(list);
  return (
    <MethodSection
      n={3}
      title="공통 CNN 기반 다중 종목 구조"
      lead="종목마다 새 CNN을 학습하지 않습니다. SPY로 학습한 CNN 가중치 한 벌을 모든 지원 종목이 함께 쓰고, 데이터·임베딩·검색 후보·위험 통계는 종목마다 따로 계산합니다."
    >
      <figure className="mt-figure">
        <div className="mt-lanes" aria-hidden="true">
          <span>공통 · 모든 종목이 함께 씀</span>
          <span>종목별 · 종목마다 따로</span>
        </div>
        <ol className="mt-flow" data-testid="multi-ticker-flow" aria-label="다중 종목 분석 흐름 7단계">
          {FLOW.map((step, i) => (
            <li key={step.title} className="mt-row">
              {step.extra && (
                <div className="mt-node mt-aux" data-scope="shared">
                  <span className="mt-tag">공통 입력</span>
                  <b>{step.extra.title}</b>
                  <span>{step.extra.detail}</span>
                  <i className="mt-arrow" data-dir="down" aria-hidden="true" />
                </div>
              )}
              <div className="mt-node mt-step" data-scope={step.scope} data-testid="flow-step">
                <span className="mt-tag">
                  {String(i + 1).padStart(2, "0")} · {step.tag}
                </span>
                <b>{step.title}</b>
                <span>{step.detail}</span>
                {i < FLOW.length - 1 && <i className="mt-arrow" data-dir={arrow(step.scope, FLOW[i + 1]?.scope)} aria-hidden="true" />}
              </div>
            </li>
          ))}
        </ol>
      </figure>
      <div className="portal-rules">
        <article data-testid="shared-vs-ticker">
          <h3>공유하는 것과 종목마다 다른 것</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>공유 · 한 벌</span>
              <b>CNN 가중치(seed 3개), 16개 입력 규칙, 미국 공통 지표, 검색 규칙·λ·급락 결합 비중·급락 기준(최대낙폭 5%)</b>
            </dd>
            <dd>
              <span>종목별 · 따로</span>
              <b>가격·거래량과 그로부터 만든 특징 5개, 임베딩, 검색 후보, 이후 20거래일 결과, HAR-X 계수·입력 지수, 급락 기준률, 데이터 신뢰성</b>
            </dd>
          </dl>
          <p>
            CNN 입력의 공포지수는 모든 종목이 미국 VIX입니다. 위험 추정(HAR-X)의 변동성지수만 종목별 검증으로 골라 SPY는 VIX, QQQ·NVDA는
            VXN(NVDA 자체 지수는 없음)을 쓰며, 계수도 그 종목 데이터로 따로 맞춥니다.
          </p>
        </article>
        <article>
          <h3>지원 종목</h3>
          <div className="table-scroll">
            <table className="portal-table" data-testid="method-tickers">
              <caption>지원 종목과 종목별 설정</caption>
              <thead>
                <tr>
                  <th scope="col">종목</th>
                  <th scope="col">CNN 공포지수</th>
                  <th scope="col">HAR-X 입력</th>
                  <th scope="col">분석 가능 기간</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.ticker}>
                    <th scope="row">
                      <Link to={t.href}>{t.ticker}</Link>
                    </th>
                    <td>{t.cnn}</td>
                    <td>{t.harx}</td>
                    <td>{rangeText(t.info, status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            분석 가능 기간은 서비스 데이터 기간이며 모델 평가 기간(5절)과 다릅니다. QQQ·NVDA 원자료는 {TICKER_DATA.QQQ.raw}부터지만 분석은
            SPY와 같은 {TICKER_DATA.QQQ.windows}부터이고, HAR-X는 {TICKER_DATA.QQQ.harx}부터 계산합니다.
          </p>
        </article>
      </div>
      <p className="footnote">
        개별 주식은 AAPL·MSFT·NVDA·TSLA를 같은 기준으로 평가해 모든 조건을 통과한 NVDA만 지원합니다(5절). 그 밖의 개별 주식과 미국 외 시장은
        지원하지 않습니다. 새 종목은 사전 등록한 평가를 통과해야 지원 목록에 오르며, 목록 밖 종목을 즉석에서 수집·계산하지 않습니다.
      </p>
    </MethodSection>
  );
}
