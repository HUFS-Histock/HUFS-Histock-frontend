const GuideIntro = ()=>{
    return (
        <section className="bg-surface">
          <div className="mx-auto w-[90%] max-w-348 grid gap-8 py-10 sm:py-13 lg:grid-cols-[1fr_minmax(20rem,32%)] lg:items-center lg:gap-12">
            <div>
              <p className="text-sm font-bold text-accent">GETTING STARTED</p>
              <h1 className="mt-5 text-[clamp(1.9rem,4vw,3.15rem)] leading-[1.36] font-extrabold tracking-tight">처음 만나는 히스톡,<br />이 순서로 시작하세요.</h1>
              <p className="mt-5 leading-relaxed text-copy">SPY의 흐름을 보고, 지금과 닮은 과거 사례를 비교하는 방법을 안내합니다.</p>
            </div>
            <aside className="rounded-xl bg-white p-6 sm:p-7">
              <h2 className="text-sm font-bold text-accent">QUICK START</h2>
              <p className="mt-3 text-lg font-bold">SPY 분석 화면 → 차트 확인</p>
              <p className="mt-1 text-sm leading-relaxed text-copy">→ AI 분석 추가 → 과거 사례 비교</p>
            </aside>
          </div>
        </section>
    )
}

export default GuideIntro;
