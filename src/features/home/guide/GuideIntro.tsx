const GuideIntro = () => {
  return (
    <header className="portal-page-head">
      <h1>이용 가이드</h1>
      <p>종목과 기준일을 고르고, 지금과 닮은 과거와 그 뒤의 위험을 비교하는 다섯 단계입니다.</p>
      <p className="portal-path">
        종목 선택 <span aria-hidden="true">›</span> 기준일·방식 <span aria-hidden="true">›</span> 주가 차트{" "}
        <span aria-hidden="true">›</span> 유사 시장 비교 <span aria-hidden="true">›</span> 위험 지표·데이터 상태
      </p>
      <p className="guide-legend" data-testid="guide-legend">
        <span>
          <span className="guide-badge real">실제 응답 예시</span> 지난 날짜 응답(현재 분석 아님)
        </span>
        <span>
          <span className="guide-badge live">서버 값</span> 지금 서버에서 받은 값
        </span>
        <span>
          <span className="guide-badge demo">설명용 그림</span> 실제 데이터 아님
        </span>
      </p>
    </header>
  );
};

export default GuideIntro;
