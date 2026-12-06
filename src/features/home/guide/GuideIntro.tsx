const GuideIntro = () => {
  return (
    <header className="portal-page-head">
      <h1>이용 가이드</h1>
      <p>시장 분석 화면에서 종목(SPY·QQQ)과 기준일을 고르고, 지금과 닮은 같은 종목의 과거 사례를 비교하는 순서입니다.</p>
      <p className="portal-path">
        종목 선택 <span aria-hidden="true">›</span> 기준일·방식 <span aria-hidden="true">›</span> 차트 확인{" "}
        <span aria-hidden="true">›</span> 과거 사례 비교 <span aria-hidden="true">›</span> 이후 20거래일{" "}
        <span aria-hidden="true">›</span> 위험 지표·데이터 상태
      </p>
      <p className="guide-legend" data-testid="guide-legend">
        <span>
          <span className="guide-badge real">실제 응답 예시</span> 운영 서버의 지난 날짜 응답을 옮긴 값(현재 분석 아님)
        </span>
        <span>
          <span className="guide-badge live">서버 값</span> 지금 연결된 서버에서 받은 값
        </span>
        <span>
          <span className="guide-badge demo">설명용 그림</span> 구조를 나타낸 모식도(실제 데이터 아님)
        </span>
      </p>
    </header>
  );
};

export default GuideIntro;
