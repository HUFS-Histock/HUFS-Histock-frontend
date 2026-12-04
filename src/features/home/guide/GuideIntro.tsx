const GuideIntro = () => {
  return (
    <header className="portal-page-head">
      <h1>이용 가이드</h1>
      <p>SPY 분석 화면에서 차트를 확인하고, 지금과 닮은 과거 사례를 비교하는 순서입니다.</p>
      <p className="portal-path">
        분석 화면 열기 <span aria-hidden="true">›</span> 차트 확인 <span aria-hidden="true">›</span> 과거 사례 비교{" "}
        <span aria-hidden="true">›</span> 보조지표 읽기
      </p>
    </header>
  );
};

export default GuideIntro;
