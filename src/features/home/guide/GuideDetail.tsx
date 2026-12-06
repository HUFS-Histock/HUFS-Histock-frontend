import { Link } from "react-router-dom";
import { percent, tone } from "../../../lib/format";
import { DIFFERENT_SD, SIMILAR_SD } from "../../analysis/evidence";
import { useTickers } from "../../ticker/useTickers";
import { AfterWindowDiagram } from "../shared/AfterWindowDiagram";
import { analysisExample as ex } from "../shared/analysisExample";
import { PathChart } from "../shared/PathChart";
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

const GuideDetail = () => {
  const tickers = useTickers();
  const { methods, failed } = useServerInfo();
  const rows = tickerRows(tickers.list);
  const methodList = methods ? Object.entries(methods.methods) : FALLBACK_METHODS;
  const detail: Record<string, Omit<InfoType, "id" | "stepNumber" | "aliases">> = {
    ticker: {
      title: "분석할 종목을 검색해 고르세요",
      description: (
        <>
          <p>
            상단 메뉴의 ‘시장 분석’을 열면 머리글에 종목 검색창이 나타납니다. 티커(QQQ)나 종목명·별칭(나스닥 100)으로 검색해 지원 종목 SPY와
            QQQ 중에서 고릅니다. 키보드로는 ↑↓로 이동하고 Enter로 고르며, Esc로 닫습니다.
          </p>
          <p>
            주소 <code>/service?ticker=QQQ</code>로 바로 열 수도 있습니다. 지원하지 않는 종목을 주소에 넣으면 기본 종목 SPY를 보여 주고 이유를
            안내합니다. ‘시장 분석’ 메뉴는 마지막으로 본 종목으로 돌아갑니다.
          </p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">
            지원 종목 <span className="guide-badge live">서버 값</span>
          </p>
          <div className="table-scroll">
            <table className="portal-table guide-table" data-testid="guide-tickers">
              <caption>지원 종목과 종목별 위험 추정 입력, 분석 가능 기간</caption>
              <thead>
                <tr>
                  <th scope="col">종목</th>
                  <th scope="col">기초지수</th>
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
                    <td>{t.underlying}</td>
                    <td>{t.harx}</td>
                    <td>{rangeText(t.info, tickers.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="portal-info-note">
            두 종목은 같은 CNN을 쓰고, 과거 사례는 고른 종목 자신의 과거에서만 찾습니다. 개별 주식은 아직 지원하지 않습니다.
          </p>
        </div>
      ),
    },
    date: {
      title: "분석 기준일을 고르세요",
      description: (
        <>
          <p>
            차트 오른쪽 위 ‘⌁ 보조지표’에서 지표를 고르고 ‘차트에 AI 분석 추가’를 누르면, 차트 아래 ‘HISTOCK AI 보조지표’에 기준일과 분석 방식이
            나타납니다. 처음에는 그 종목의 최신 분석 가능일로 분석합니다.
          </p>
          <p>
            다른 날을 보려면 기준일을 바꾸고 ‘분석하기’를 누르세요. 휴장일을 고르면 직전 거래일로 분석하고 알려 주며, 종목을 바꿨을 때 날짜가 그
            종목의 분석 가능 기간 밖이면 가장 가까운 분석 가능일로 옮기고 안내합니다.
          </p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">기준일(D0)</p>
          <dl className="portal-facts stacked">
            <dd>
              <span>뜻</span>
              <b>분석 구간 20거래일의 마지막 날입니다. 그날 장 마감 때 알 수 있었던 값만 씁니다.</b>
            </dd>
            <dd>
              <span>고를 수 있는 범위</span>
              <b>종목마다 다르며, 입력 옆 ‘분석 가능 시작 ~ 최신’ 표시와 같습니다(서버 값).</b>
            </dd>
            <dd>
              <span>최신 기준일</span>
              <b>이후 20거래일이 아직 오지 않았으므로 결과는 ‘관측 전’으로 비워 둡니다.</b>
            </dd>
          </dl>
          <p className="portal-info-note">CNN은 2021년까지 학습한 모델이라, 그 이전 날짜의 결과는 당시 실시간으로 만든 예측이 아닙니다.</p>
        </div>
      ),
    },
    method: {
      title: "분석 방식을 고르세요",
      description: (
        <>
          <p>
            기본은 통계 요약(B2)과 CNN 패턴(E7)을 함께 쓰는 하이브리드입니다. ‘분석 방식’에서 CNN 패턴이나 통계 요약으로 바꿔 같은 기준일의
            사례가 어떻게 달라지는지 비교할 수 있습니다.
          </p>
          <p>방식마다 유사도 계산이 달라 사례와 순위가 바뀔 수 있습니다. 어느 방식이 항상 더 정확한 것은 아닙니다.</p>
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
            {methods ? "지금 연결된 AI 서버가 알려 준 설정입니다." : failed ? "서버 설정을 받지 못해 지난 운영 설정을 표시합니다." : "서버 설정을 확인하는 중입니다."}{" "}
            자세한 계산은 <Link to="/method#method-hybrid">분석 방법 4절</Link>을 참고하세요.
          </p>
        </div>
      ),
    },
    chart: {
      title: "실제 차트와 조회 기간을 확인하세요",
      description: (
        <>
          <p>
            ‘차트 · 시세’ 탭에서 일봉 차트를 캔들이나 선으로 봅니다. 이동평균(5·20·60·120일)을 함께 표시하고, 마우스 휠로 확대한 뒤 끌거나 가로로
            스크롤해 옮기며, ‘원래 구간’으로 되돌립니다. ‘종목정보’ 탭에는 종목 소개와 분석 구성이 있습니다.
          </p>
          <p>
            조회 기간 20·60·120거래일은 차트에 보이는 범위일 뿐이고, 분석 구간은 언제나 기준일까지 20거래일입니다. 시세 제공이 꺼진 환경에서는
            차트를 AI 누적 수익률(시작값 100) 선으로 그립니다.
          </p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">조회 기간과 분석 구간</p>
          <RangeDiagram />
          <p className="portal-info-note">시세는 실시간이 아니며, 화면 아래에 가격·거래량과 분석의 출처를 표시합니다.</p>
        </div>
      ),
    },
    top5: {
      title: "같은 종목의 유사 사례 Top 5를 보세요",
      description: (
        <>
          <p>
            AI 분석을 추가하면 차트 위에 Top 5 사례가, 차트 아래에 ‘비슷했던 과거의 순간’ 표가 나타납니다. 표에서 기준일, 유사도 점수, 이후
            20거래일 수익률·변동성·최대낙폭, 급락 여부를 확인합니다.
          </p>
          <p>
            사례는 고른 종목 자신의 과거에서만, 이후 20거래일 결과가 기준일 전에 끝난 날 중에서 찾습니다. 표 머리의 ‘표시 N개 · 위험 통계
            M개’처럼 화면에 보이는 사례 수와 위험 계산에 쓰는 이웃 수는 다를 수 있습니다.
          </p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">비슷했던 과거의 순간 · 상위 3개</p>
          <div className="table-scroll">
            <table className="portal-table">
              <caption>유사 사례 상위 3개 예시</caption>
              <thead>
                <tr>
                  <th scope="col">기준일</th>
                  <th scope="col">유사도 점수</th>
                  <th scope="col">이후 20거래일</th>
                </tr>
              </thead>
              <tbody>
                {ex.cases.slice(0, 3).map((c) => (
                  <tr key={c.date}>
                    <th scope="row">{c.date}</th>
                    <td>{c.similarity.toFixed(3)}</td>
                    <td className={tone(c.returnRate)}>{percent(c.returnRate, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <RealExample />
          <p className="portal-info-note">유사도는 흐름이 닮은 정도를 나타내는 점수(−1~1)이며 상승 확률이 아닙니다.</p>
        </div>
      ),
    },
    hover: {
      title: "마우스를 올려 현재와 겹쳐 보세요",
      description: (
        <p>
          Top 5 사례에 마우스를 올리거나 키보드로 포커스하면, 현재 20거래일 위에 과거 구간을 시작값 100으로 맞춰 겹쳐 그립니다. 현재는 파랑, 과거는
          보라 선입니다. 가격 수준이 아니라 흐름의 모양을 비교하는 화면입니다.
        </p>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">겹쳐 보기 · 1위 사례</p>
          <PathChart
            current={ex.cumulativeReturns}
            past={ex.topCasePath}
            label={`${ex.label} 예시의 현재 20거래일과 1위 과거 사례 흐름(시작값 100)`}
          />
          <RealExample />
        </div>
      ),
    },
    compare: {
      title: "비슷했던 과거와 나란히 비교하세요",
      description: (
        <>
          <p>
            사례를 클릭하거나 Enter를 누르면 왼쪽에 과거, 오른쪽에 현재를 나란히 보여 줍니다. 표의 ‘차트로 비교하기 →’로도 열 수 있고, ‘← 단일
            차트로’를 누르면 돌아갑니다.
          </p>
          <p>비교 화면 아래 ‘검색 근거’에서 유사도 구성과 시장 지표 8개의 현재·과거 값을 함께 확인할 수 있습니다.</p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">검색 근거에서 볼 수 있는 것</p>
          <ul className="portal-checks">
            <li>최종 유사도와 통계 요약(B2) · CNN 패턴(E7) 점수</li>
            <li>VIX · 변동성 · 수익률 · 고점 대비 · 금리 · 물가 등 8개 지표 비교</li>
            <li>
              표준화 차이 {SIMILAR_SD}σ 미만 비슷 · {DIFFERENT_SD}σ 초과 다름
            </li>
          </ul>
          <p className="portal-info-note">VIX는 모든 종목에 공통인 미국 공포지수이고, 변동성·수익률·고점 대비는 고른 종목의 값입니다.</p>
        </div>
      ),
    },
    after: {
      title: "기준일 이후 20거래일을 확인하세요",
      description: (
        <>
          <p>
            ‘이후 20거래일 숨김/표시 중’ 버튼으로 기준일(D0) 오른쪽에 D+1~D+20을 이어 봅니다. 과거 사례는 실제로 일어난 결과이고, 현재는 관측된
            날까지만 그리며 최신 기준일이면 ‘관측 전’으로 비워 둡니다.
          </p>
          <p>
            ‘Top 5 사례의 이후 20거래일 흐름’은 D0 종가를 0%로 맞춰 다섯 사례의 실제 결과를 겹친 것입니다. 범위와 중앙값은 과거 결과의 요약이며
            현재의 예측이나 신뢰구간이 아닙니다.
          </p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">분석 구간과 관찰 구간</p>
          <AfterWindowDiagram />
        </div>
      ),
    },
    indicators: {
      title: "위험 지표와 AI 산출 근거를 읽어보세요",
      description: (
        <>
          <p>
            차트 아래에 기준일의 VIX와 최근 20거래일 실현 변동성이 나오고, 보조지표에서 고른 변동성 추정(HAR-X) · 급락 추정 확률 · 수익률 범위가
            표시됩니다. QQQ는 위험 추정 입력인 VXN을 ‘위험 추정(HAR-X) 입력 변동성지수’로 따로 보여 줍니다.
          </p>
          <p>
            급락 확률의 ‘산출 근거 보기’에서 HAR-X 추정, 유사 사례 추정, 결합 방식을 확인하고, ‘유사도 점수 구성 보기’에서 사례별 B2·E7 점수를 볼
            수 있습니다. 모두 추정값이며 미래를 확정하지 않습니다.
          </p>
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
          <p className="portal-info-note">
            결합 방식 {ex.crashModel} · HAR-X를 계산할 수 없는 초기 날짜는 사례 기반 값만 표시합니다.
          </p>
          <RealExample />
        </div>
      ),
    },
    reliability: {
      title: "데이터 상태 안내를 확인하세요",
      description: (
        <>
          <p>
            새 데이터는 검증을 통과해야 반영되고, 실패하면 갱신을 보류한 채 마지막 정상 데이터로 분석합니다. 종목마다 따로 관리해 한 종목의 갱신
            실패가 다른 종목에 영향을 주지 않습니다.
          </p>
          <p>
            문제가 있으면 홈과 분석 화면 위쪽에 안내가 나타나고, 지표가 그날 값이 아니면 실제 관측일을 함께 표시합니다. 서버에 연결할 수 없을 때
            저장된 분석으로 몰래 바꾸지 않고 오류와 다시 시도 방법을 알립니다.
          </p>
        </>
      ),
      detail: (
        <div className="portal-info">
          <p className="portal-info-title">화면에 나올 수 있는 안내</p>
          <dl className="portal-facts stacked" data-testid="guide-notices">
            <dd>
              <span>최신 데이터 갱신 보류</span>
              <b>새 데이터가 검증을 통과하지 못해 직전 정상 데이터로 분석합니다.</b>
            </dd>
            <dd>
              <span>일부 경제 지표가 오래됨</span>
              <b>분석에 쓴 일부 지표가 허용 지연보다 오래되어, 결과를 참고용으로만 봐야 합니다.</b>
            </dd>
            <dd>
              <span>데이터 갱신 지연</span>
              <b>데이터가 몇 거래일 늦어 오늘 시세를 반영한 분석이 아닙니다.</b>
            </dd>
            <dd>
              <span>일부 지표 수집 실패</span>
              <b>마지막 갱신에서 일부 지표를 받지 못해 허용 범위 안의 직전 관측값으로 분석했습니다.</b>
            </dd>
            <dd>
              <span>관측일 안내</span>
              <b>마지막 거래일의 VIX·금리는 다음 날 게시되므로 직전 관측값을 쓰고 그 날짜를 표시합니다(정상 게시 지연).</b>
            </dd>
          </dl>
          <p className="portal-info-note">
            어떤 검사를 하는지는 <Link to="/method#method-validity">분석 방법 9절</Link>에서 설명합니다.
          </p>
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
