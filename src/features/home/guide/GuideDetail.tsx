import { percent, tone } from "../../../lib/format";
import { DIFFERENT_SD, SIMILAR_SD } from "../../analysis/evidence";
import { analysisExample as ex } from "../shared/analysisExample";
import GuideStepCard from "./GuideStepCard";
import type { InfoType } from "./GuideStepCard";

const stepInfos: InfoType[] = [
  {
    id: "spy",
    stepNumber: "STEP 01",
    title: "SPY 분석 화면을 열어보세요",
    description:
      "히스톡의 분석 대상은 S&P 500을 추종하는 미국 ETF SPY입니다. 상단 메뉴의 ‘시장 분석’을 누르면 SPY 차트와 분석 기준일을 볼 수 있습니다.",
    detail: (
      <div className="portal-info">
        <p className="portal-info-title">분석 대상</p>
        <dl className="portal-facts">
          <dd>
            <span>종목</span>
            <b>SPY · SPDR S&amp;P 500</b>
          </dd>
          <dd>
            <span>구분</span>
            <b>미국 ETF · NYSE Arca</b>
          </dd>
          <dd>
            <span>분석 예시</span>
            <b>{ex.label}</b>
          </dd>
        </dl>
      </div>
    ),
  },
  {
    id: "chart",
    stepNumber: "STEP 02",
    title: "일봉 기준으로 차트 흐름을 확인하세요",
    description:
      "시세가 제공되면 20·60·120거래일 범위와 캔들·선 표시를 선택할 수 있습니다. 시세를 제공하지 않는 구간은 시작값을 100으로 맞춘 누적 수익률 선으로 표시합니다.",
    detail: (
      <div className="portal-info">
        <p className="portal-info-title">차트 · 시세</p>
        <ul className="portal-checks">
          <li>일봉 기준 · 20/60/120거래일 조회</li>
          <li>시세 미제공 시 누적 수익률 선</li>
        </ul>
        <p className="portal-info-note">조회 기간을 바꿔도 모델의 비교 구간은 20거래일입니다.</p>
      </div>
    ),
  },
  {
    id: "compare",
    stepNumber: "STEP 03",
    title: "비슷했던 과거와 나란히 비교하세요",
    description:
      "보조지표에서 ‘차트에 AI 분석 추가’를 누르면 유사 사례가 최대 5개 표시됩니다. 사례에 마우스를 올리거나 키보드로 포커스하면 시작값을 100으로 맞춰 겹쳐 보고, 선택하면 과거와 현재를 나란히 비교합니다. 비교 화면 아래 ‘검색 근거’에서 유사도 구성과 시장 지표 8개의 현재·과거 값을 확인할 수 있습니다.",
    detail: (
      <div className="portal-info">
        <p className="portal-info-title">비슷했던 과거의 순간 · 상위 3개 예시</p>
        <table className="portal-table">
          <thead>
            <tr>
              <th scope="col">기준일</th>
              <th scope="col">유사도</th>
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
        <ul className="portal-checks portal-checks-small">
          <li>최종 유사도와 통계 요약(B2) · CNN 패턴(E7) 점수</li>
          <li>VIX · 변동성 · 수익률 · 고점 대비 · 금리 · 물가 등 8개 지표 비교</li>
          <li>표준화 차이 {SIMILAR_SD}σ 미만 비슷 · {DIFFERENT_SD}σ 초과 다름</li>
        </ul>
        <p className="portal-info-note">
          {ex.label} · {ex.source} 예시. 유사도는 흐름이 닮은 정도이며 상승 확률이 아닙니다.
        </p>
      </div>
    ),
  },
  {
    id: "indicators",
    stepNumber: "STEP 04",
    title: "AI 보조지표와 산출 근거를 읽어보세요",
    description:
      "차트 아래에는 기준일의 VIX와 최근 20거래일 실현 변동성, 그리고 보조지표에서 고른 변동성 추정(HAR-X) · 급락 추정 확률 · 수익률 범위가 표시됩니다. 급락 확률의 ‘산출 근거 보기’에서 HAR-X 추정, 유사 사례 추정, 결합 방식을 확인하고, ‘유사도 점수 구성 보기’에서 사례별 B2·E7 점수를 볼 수 있습니다.",
    detail: (
      <div className="portal-info">
        <p className="portal-info-title">HISTOCK AI 보조지표 · 예시</p>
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
          결합 방식 {ex.crashModel} · HAR-X 학습 이력이 부족한 초기 날짜는 사례 기반 값만 표시합니다. {ex.label} 예시.
        </p>
      </div>
    ),
  },
];

const GuideDetail = () => {
  return (
    <div className="portal-steps">
      {stepInfos.map((info) => (
        <GuideStepCard key={info.id} {...info} />
      ))}
    </div>
  );
};

export default GuideDetail;
