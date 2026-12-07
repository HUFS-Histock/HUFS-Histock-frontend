import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { percent, tone } from "../../../lib/format";
import { featureValue, gradeText, similarityGrade } from "../../analysis/evidence";
import { DEFAULT_TICKER, searchExample } from "../../../lib/tickers";
import { useTickers } from "../../ticker/useTickers";
import { AfterWindowDiagram } from "../shared/AfterWindowDiagram";
import { analysisExample as ex } from "../shared/analysisExample";
import { rangeText, tickerRows } from "../shared/supportedTickers";
import { useServerInfo } from "../shared/useServerInfo";
import GuideStepCard from "./GuideStepCard";
import type { InfoType } from "./GuideStepCard";
import { GUIDE_STEPS, stepNo } from "./guideSteps";

const LABELS: Record<string, string> = { hybrid: "하이브리드", e7_cnn: "CNN 패턴", summary: "통계 요약" };
const FALLBACK_METHODS: [string, string][] = [
  ["hybrid", ex.methodDesc],
  ["e7_cnn", "E7 CNN 임베딩만 (seed 3개 평균)"],
  ["summary", "B2 통계 요약만 (딥러닝 없음)"],
];

/** 예시 출처 표기: 실제 응답을 옮긴 지난 날짜 예시. */
const RealExample = () => (
  <p className="portal-info-note">
    <span className="guide-badge real">{ex.kind}</span> {ex.label} · {ex.source}. {ex.note}
  </p>
);

/** 조회 기간(표시 범위)과 분석 구간(20거래일)의 관계를 나타낸 모식도. */
function RangeDiagram() {
  return (
    <figure className="range-diagram" data-testid="range-diagram">
      <figcaption>
        <span className="guide-badge demo">설명용 그림</span> 실제 데이터가 아닙니다.
      </figcaption>
      <ul>
        {[20, 60, 120].map((n) => (
          <li key={n}>
            <span className="range-label">{n}거래일 조회</span>
            <span className="range-track" aria-hidden="true">
              <i className="range-shown" style={{ width: `${(n / 120) * 100}%` }} />
              <i className="range-window" style={{ width: `${(20 / 120) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="range-legend">
        <span>
          <i className="range-key shown" aria-hidden="true" /> 차트에 보이는 범위
        </span>
        <span>
          <i className="range-key window" aria-hidden="true" /> 분석 구간: 기준일까지 20거래일(항상 같음)
        </span>
      </p>
    </figure>
  );
}

/** 단계 설명 아래의 꼭 필요한 조작만 짧게 나열한다. */
const Ops = ({ items }: { items: ReactNode[] }) => (
  <ul className="method-bullets guide-ops">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);

const GuideDetail = () => {
  const tickers = useTickers();
  const { methods, failed } = useServerInfo();
  const rows = tickerRows(tickers.list);
  // 예시 종목도 서버 목록에서 고른다(활성 종목을 줄인 구성에서 목록 밖 종목을 예로 들지 않음).
  const exampleTicker = rows.find((t) => t.ticker !== DEFAULT_TICKER)?.ticker ?? DEFAULT_TICKER;
  const methodList = methods ? Object.entries(methods.methods) : FALLBACK_METHODS;
  const detail: Record<string, Omit<InfoType, "id" | "stepNumber" | "aliases">> = {
    ticker: {
      title: "종목을 고르세요",
      description: (
        <>
          <p>‘시장 분석’ 머리글의 검색창에 티커나 이름(예: {searchExample(tickers.list)})을 입력해 지원 종목을 고릅니다. 과거 사례는 고른 종목의 과거에서만 찾습니다.</p>
          <Ops
            items={[
              "↑↓로 이동, Enter로 선택, Esc로 닫기",
              <>
                주소로 바로 열기: <code>/service?ticker={exampleTicker}</code> (지원하지 않는 종목은 SPY로 열고 안내)
              </>,
            ]}
          />
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">
            지원 종목 <span className="guide-badge live">서버 값</span>
          </p>
          <div className="table-scroll">
            <table className="portal-table guide-table" data-testid="guide-tickers">
              <caption>지원 종목과 위험 추정 지수, 분석 가능 기간</caption>
              <thead>
                <tr>
                  <th scope="col">종목</th>
                  <th scope="col">위험 추정 지수</th>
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
                    <td>{rangeText(t.info, tickers.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ),
    },
    date: {
      title: "기준일과 분석 방식을 고르세요",
      description: (
        <>
          <p>
            차트 오른쪽 위 ‘⌁ 보조지표’에서 ‘차트에 AI 분석 추가’를 누르면 그 종목의 최신 분석 가능일로 분석합니다. 기준일(D0)은 비교할
            20거래일의 마지막 날입니다.
          </p>
          <Ops
            items={[
              "기준일이나 분석 방식을 바꾼 뒤 ‘분석하기’를 누릅니다.",
              "휴장일이나 그 종목의 분석 가능 기간 밖 날짜는 가장 가까운 분석 가능일로 옮기고 안내합니다.",
            ]}
          />
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">
            분석 방식{" "}
            {methods ? <span className="guide-badge live">서버 값</span> : <span className="guide-badge real">{ex.retrieved} 운영 설정</span>}
          </p>
          <dl className="portal-facts stacked" data-testid="guide-methods">
            {methodList.map(([key, desc]) => (
              <dd key={key}>
                <span>{LABELS[key] ?? key}</span>
                <b>{desc}</b>
              </dd>
            ))}
          </dl>
          <p className="portal-info-note">
            {methods ? "" : failed ? "서버 설정을 받지 못해 지난 운영 설정을 표시합니다. " : "서버 설정을 확인하는 중입니다. "}
            기본은 하이브리드이며, 방식을 바꾸면 사례가 달라질 수 있습니다. 계산 방법은 <Link to="/method#method-search">분석 방법 2절</Link>에
            있습니다.
          </p>
        </div>
      ),
    },
    chart: {
      title: "주가 차트를 확인하세요",
      description: (
        <>
          <p>
            ‘차트 · 시세’ 탭에서 일봉을 캔들이나 선으로 보고 이동평균(5·20·60·120일)을 켭니다. 조회 기간 20·60·120거래일은 보이는 범위일 뿐,
            분석 구간은 언제나 기준일까지 20거래일입니다.
          </p>
          <Ops
            items={[
              "마우스 휠로 확대, 끌어서 이동, ‘원래 구간’으로 되돌리기",
              "시세 제공이 꺼진 환경에서는 AI 누적 수익률(시작값 100) 선으로 그립니다.",
            ]}
          />
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">조회 기간과 분석 구간</p>
          <RangeDiagram />
        </div>
      ),
    },
    compare: {
      title: "비슷했던 과거와 비교하세요",
      description: (
        <>
          <p>
            AI 분석을 추가하면 같은 종목의 과거에서 지금과 닮은 사례 Top 5가 차트 위와 아래 표에 나타납니다. 유사도(−1~1)는 흐름이 닮은
            정도이며 상승 확률이 아닙니다.
          </p>
          <Ops
            items={[
              "사례에 마우스를 올리면 현재 20거래일 위에 과거 흐름을 시작값 100으로 겹쳐 그립니다.",
              "사례를 클릭하면 과거와 현재를 나란히 보여 주고, 아래 ‘검색 근거’에서 지표별 차이를 봅니다. ‘← 단일 차트로’로 돌아갑니다.",
              "‘이후 20거래일’ 버튼은 기준일 뒤의 실제 흐름을 잇습니다. 최신 기준일은 ‘관측 전’으로 비워 둡니다.",
            ]}
          />
          <h3 className="guide-subhead">현재와 과거의 시장 지표 비교</h3>
          <p>
            사례를 클릭하면 ‘검색 근거’ 아래 표에서 선택한 과거 사례와 현재의 시장 지표를 비교할 수 있습니다. 최근 20일 수익률·변동성, VIX(공포지수)와
            VIX 기간구조, 1년 고점 대비, 2년 금리, 장단기 금리차, 물가상승률을 보며 두 시장이 어떤 점에서 비슷하고 다른지 확인해 보세요. ‘판단’
            칸은 지표마다 비슷·중간·다름으로 알려 줍니다.
          </p>
          <p>차트의 움직임과 함께 시장 환경을 비교하면 AI가 찾은 유사 사례를 이해하는 데 도움이 됩니다.</p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">분석 구간과 이후 20거래일</p>
          <AfterWindowDiagram />
          <p className="portal-info-note">Top 5 이후 흐름의 범위·중앙값은 과거 결과의 요약이며 예측이나 신뢰구간이 아닙니다.</p>
          <p className="portal-info-title guide-next-title">현재와 과거의 시장 지표 비교</p>
          <div className="table-scroll">
            <table className="portal-table guide-table" data-testid="guide-feature-example">
              <caption>현재(2026.11.02)와 1위 사례(2022.09.02)의 지표 비교, 8개 중 4개</caption>
              <thead>
                <tr>
                  <th scope="col">지표</th>
                  <th scope="col">현재</th>
                  <th scope="col">과거</th>
                  <th scope="col">판단</th>
                </tr>
              </thead>
              <tbody>
                {ex.topCaseFeatures.map((f) => {
                  const grade = similarityGrade(f.diff_sd);
                  return (
                    <tr key={f.key}>
                      <th scope="row">{f.label}</th>
                      <td>{featureValue(f.key, f.query)}</td>
                      <td>{featureValue(f.key, f.case)}</td>
                      <td>{grade && <span className={`grade ${grade}`}>{gradeText[grade]}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="portal-info-note">
            <span className="guide-badge real">{ex.kind}</span> SPY · 2026.11.02 · 1위 사례 2022.09.02 · 로컬 서버 응답({ex.topCaseFeaturesRetrieved} 조회).{" "}
            {ex.note}
          </p>
        </div>
      ),
    },
    indicators: {
      title: "위험 지표와 데이터 상태를 확인하세요",
      description: (
        <>
          <p>
            차트 아래에 변동성 추정(HAR-X), 급락 추정 확률, 유사 사례 수익률 범위가 나옵니다. 모두 추정값이며 ‘산출 근거 보기’에서 계산 근거를
            볼 수 있습니다.
          </p>
          <Ops
            items={[
              "데이터 갱신이 보류·지연되면 화면 위쪽에 안내가 나오고, 마지막 정상 데이터로 분석합니다.",
              "지표가 그날 값이 아니면 실제 관측일을 함께 표시합니다.",
            ]}
          />
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">HISTOCK AI 보조지표</p>
          <dl className="portal-mini-metrics">
            <div>
              <dt>변동성 추정</dt>
              <dd>{percent(ex.volatility)}</dd>
            </div>
            <div>
              <dt>급락 추정 확률</dt>
              <dd>{percent(ex.crashProbability)}</dd>
            </div>
            <div>
              <dt>수익률 중앙값</dt>
              <dd className={tone(ex.returnQuantiles.p50)}>{percent(ex.returnQuantiles.p50, true)}</dd>
            </div>
          </dl>
          <RealExample />
          <p className="portal-info-title guide-notices-title">화면에 나올 수 있는 안내</p>
          <dl className="portal-facts stacked" data-testid="guide-notices">
            <dd>
              <span>최신 데이터 갱신 보류</span>
              <b>새 데이터가 검증을 통과하지 못해 직전 정상 데이터로 분석합니다.</b>
            </dd>
            <dd>
              <span>데이터 갱신 지연 · 지표가 오래됨</span>
              <b>데이터나 일부 지표가 허용 기간보다 늦어 참고용으로 봐야 합니다.</b>
            </dd>
            <dd>
              <span>관측일 안내</span>
              <b>마지막 거래일의 VIX·금리는 다음 날 게시되어 직전 값을 쓰고 그 날짜를 표시합니다.</b>
            </dd>
          </dl>
        </div>
      ),
    },
  };
  return (
    <div className="portal-steps" data-testid="guide-steps">
      {GUIDE_STEPS.map(({ id, aliases }, i) => (
        <GuideStepCard key={id} id={id} stepNumber={`STEP ${stepNo(i)}`} aliases={aliases} {...detail[id]} />
      ))}
    </div>
  );
};

export default GuideDetail;
