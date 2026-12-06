/**
 * 기준일(D0) 앞 20거래일(분석 구간)과 뒤 20거래일(관찰 구간)의 관계를 보여 주는 설명용 모식도.
 * 값·가격 흐름을 그리지 않는다(실제 데이터가 아님). 분석 방법과 이용 가이드가 함께 쓴다.
 */
export function AfterWindowDiagram() {
  return (
    <figure className="aw-diagram" data-testid="after-window-diagram">
      <figcaption>
        <span className="guide-badge demo">설명용 그림</span> 구간 관계를 나타낸 모식도이며 실제 데이터가 아닙니다.
      </figcaption>
      <div className="aw-row aw-axis" aria-hidden="true">
        <span />
        <span className="aw-ticks">
          <span>D-19</span>
          <span>D0 기준일</span>
          <span>D+20</span>
        </span>
      </div>
      <ul className="aw-rows">
        <li className="aw-row">
          <span className="aw-label">과거 사례</span>
          <span className="aw-bar">
            <span className="aw-seg in">분석 20일</span>
            <span className="aw-seg obs">실제 결과 20일</span>
          </span>
        </li>
        <li className="aw-row">
          <span className="aw-label">현재 · 지난 기준일</span>
          <span className="aw-bar">
            <span className="aw-seg in">분석 20일</span>
            <span className="aw-seg obs part">관측된 날</span>
            <span className="aw-seg pending">미확정</span>
          </span>
        </li>
        <li className="aw-row">
          <span className="aw-label">현재 · 최신 기준일</span>
          <span className="aw-bar">
            <span className="aw-seg in">분석 20일</span>
            <span className="aw-seg empty">관측 전 (값을 만들지 않음)</span>
          </span>
        </li>
      </ul>
      <p className="aw-note">
        D-19~D0(실제 거래일 20일)으로 유사도를 계산하고, D+1~D+20은 결과를 확인하는 관찰 구간입니다. D0는 한 번만 표시하며, 관찰 구간
        값은 검색·순위·위험 계산에 쓰지 않습니다.
      </p>
    </figure>
  );
}
