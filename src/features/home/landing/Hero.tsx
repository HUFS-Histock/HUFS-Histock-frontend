import { Link } from "react-router-dom"; 
import Preview from "./Preview";

const Hero = ()=>{
    return (
        <section className="bg-surface">
          <div className="mx-auto w-[90%] max-w-348 grid items-center gap-9 py-11 sm:py-15 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12 lg:py-16">
            <div>
              <p className="text-sm font-bold text-accent">HISTORY MEETS STOCK</p>
              <h1 className="mt-6 text-[clamp(1.9rem,4vw,3.15rem)] leading-[1.36] font-extrabold tracking-tight">
                과거의 시장에서,<br /><span className="text-accent">투자의 힌트를 찾다.</span>
              </h1>
              <p className="mt-6 text-base leading-[1.8] text-copy sm:text-lg">SPY의 현재 흐름과 닮은 과거를 비교하고,<br />유사 사례의 수익률과 리스크를 살펴보세요.</p>
              <div className="mt-8 sm:mt-9">
                <Link className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:min-w-48" to="/service">히스톡 시작하기</Link>
              </div>
              <p className="mt-6 text-xs leading-relaxed text-copy">SPY 일봉 기반 분석 &nbsp;/&nbsp; 과거 유사 국면 비교 &nbsp;/&nbsp; AI 보조지표</p>
            </div>
            <Preview/>
          </div>
        </section>
    )
}

export default Hero;
