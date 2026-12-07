import { Link } from "react-router-dom";
import type { TickerList } from "../../../lib/tickers";
import { harxGroups, rangeText, tickerRows } from "../shared/supportedTickers";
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
    extra: { title: "미국 공통 지표 한 벌", detail: "VIX·VIX3M·금리·CPI·FOMC" },
  },
  { title: "공통 특징 추출", detail: "20거래일 × 16개 특징, 같은 규칙", scope: "shared", tag: "공통 규칙" },
  { title: "공통 CNN", detail: "seed 3개 가중치를 한 번 읽어 공유", scope: "shared", tag: "공통 가중치" },
  { title: "종목별 임베딩", detail: "20거래일 구간마다 64개 숫자", scope: "ticker", tag: "종목별" },
  { title: "같은 종목의 과거 사례 검색", detail: "종목끼리 섞지 않음", scope: "ticker", tag: "종목별" },
  { title: "위험 추정", detail: "그 종목 데이터로 맞춘 HAR-X·급락 기준률", scope: "ticker", tag: "종목별" },
];

/**
 * AI src/models/encoders.py CNNEncoder(n_features=16, hidden=64, emb_dim=64, dilations=(1,2,4,8)) 그대로.
 * 블록 = x + Conv(GELU(Conv(GELU(x)))), Conv1d 커널 3·padding=dilation. 파라미터 seed당 104,064개.
 */
const LAYERS: [string, string][] = [
  ["입력", "20거래일 × 16개 특징"],
  ["입력 투영", "Linear 16 → 64 (날마다)"],
  ["잔차 팽창 합성곱 × 4", "Conv1d 커널 3 · 팽창 1·2·4·8 · GELU"],
  ["시간축 최댓값 풀링", "20일 → 1"],
  ["출력", "Linear 64 → 64 · 64차원 임베딩"],
];

/** 다음 단계로 가는 화살표 방향(같은 줄이면 아래, 줄이 바뀌면 대각선, 좁은 화면은 모두 아래). 장식이라 CSS로만 그린다. */
function arrow(from: Scope, to: Scope | undefined): "down" | "right" | "left" | undefined {
  if (!to) return undefined;
  if (from === to) return "down";
  return from === "shared" ? "right" : "left";
}

type Props = { list: TickerList | null; status: "loading" | "ok" | "error" };

/** 3절 AI 분석 구조: 20거래일 입력 → 공통 CNN 임베딩 → 같은 종목 과거 검색, 공통 CNN을 여러 종목이 쓰는 구조. 지원 종목은 서버 목록. */
export default function AiStructure({ list, status }: Props) {
  const rows = tickerRows(list);
  return (
    <MethodSection
      n={3}
      title="AI 분석 구조"
      lead="기준일까지 20거래일의 16개 특징을 CNN이 64개 숫자(임베딩)로 요약하고, 같은 종목의 과거 구간 가운데 임베딩이 가장 닮은 구간을 찾습니다. CNN 한 벌을 모든 지원 종목이 함께 씁니다."
    >
      <figure className="mt-figure">
        <div className="mt-lanes" aria-hidden="true">
          <span>공통 · 모든 종목이 함께 씀</span>
          <span>종목별 · 종목마다 따로</span>
        </div>
        <ol className="mt-flow" data-testid="multi-ticker-flow" aria-label="분석 흐름 7단계">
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
          <h3>공통 CNN과 종목별 계산</h3>
          <dl className="portal-facts stacked">
            <dd>
              <span>모든 종목 공통</span>
              <b>CNN 가중치(seed 3개), 16개 특징 규칙, 미국 공통 지표, 검색 규칙, 급락 기준(최대낙폭 5%)</b>
            </dd>
            <dd>
              <span>종목마다 따로</span>
              <b>가격·거래량 특징, 임베딩, 검색 후보, 이후 20거래일 결과, HAR-X 계수·입력 지수, 급락 기준률, 데이터 검증</b>
            </dd>
          </dl>
          <p>
            CNN 입력의 공포지수는 모든 종목이 미국 VIX이고, 위험 추정(HAR-X)의 변동성지수는 종목별로 씁니다({harxGroups(rows)}).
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
                    <td>{t.harx}</td>
                    <td>{rangeText(t.info, status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>목록에 없는 종목과 미국 외 시장은 지원하지 않으며, 목록 밖 종목을 즉석에서 수집·계산하지 않습니다.</p>
        </article>
      </div>
      <details className="research-details" data-testid="cnn-details">
        <summary>
          CNN 구조 자세히 <small>레이어 · 학습</small>
        </summary>
        <div className="research-body">
          <h3>E7 CNN 구조 · seed당 파라미터 104,064개</h3>
          <ol className="cnn-arch" data-testid="cnn-architecture" aria-label="E7 CNN 구조: 입력에서 임베딩까지">
            {LAYERS.map(([name, detail]) => (
              <li key={name}>
                <b>{name}</b>
                <span>{detail}</span>
              </li>
            ))}
          </ol>
          <ul className="method-bullets">
            <li>대조 학습: 같은 구간의 변형과 바로 옆 구간은 가깝게, 다른 시기의 구간은 멀게 배웁니다. 검색에는 임베딩만 씁니다.</li>
            <li>SPY 2008~2021년 데이터로 학습한 뒤 가중치를 고정했습니다. 종목별로 다시 학습하지 않습니다.</li>
          </ul>
        </div>
      </details>
      <p className="footnote">
        CNN은 2021년까지의 데이터로 학습한 고정 모델이라, 그 이전 날짜의 결과는 당시의 실시간 예측이 아닙니다.
      </p>
    </MethodSection>
  );
}
