const Preview = ()=>{
    return(
        <figure className="min-w-0">
            <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_18px_40px_-18px_rgba(21,57,43,.24)]">
            <div className="relative bg-[#e8f0eb] px-12 py-2.5 text-center text-xs text-copy">
                <span aria-hidden="true" className="absolute top-1/2 left-3 flex -translate-y-1/2 gap-1.5">
                <span className="size-1.5 rounded-full bg-[#a6beb0]"></span><span className="size-1.5 rounded-full bg-[#a6beb0]"></span><span className="size-1.5 rounded-full bg-[#a6beb0]"></span>
                </span>
                HISTOCK / 미국 · ETF / SPY
            </div>
            <div className="flex items-center gap-3 border-b border-line px-3 py-3 sm:gap-6 sm:px-5">
                <span className="font-extrabold text-[#171b21]">HISTOCK</span>
                <span className="min-w-0 max-w-60 flex-1 truncate rounded-md bg-[#f2f4f6] px-2.5 py-2 text-xs text-muted">종목명·지수명 검색</span>
                <span className="ml-auto shrink-0 text-xs font-bold text-accent">미국 · ETF</span>
            </div>
            <div className="p-3 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div>
                    <p className="flex flex-wrap items-baseline gap-x-3"><strong className="text-xl font-extrabold text-[#171b21] sm:text-2xl">SPY</strong><span className="text-xs text-muted">SPDR S&amp;P 500</span></p>
                    <p className="mt-1 text-xs text-muted">최근 20거래일 · 일별</p>
                </div>
                <div className="text-right tabular-nums">
                    <p className="text-lg font-extrabold text-[#171b21] sm:text-2xl">752.10 USD</p>
                    <p className="mt-1 text-xs font-semibold text-down">▼ 3.62 (−0.48%)</p>
                </div>
                </div>
                <div role="img" aria-label="SPY의 20거래일 캔들 차트 예시. 등락을 거쳐 마지막 구간에서 하락했습니다." className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 text-[0.625rem] text-muted sm:text-xs">
                <div className="relative h-32 sm:h-44">
                    <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
                    <span className="border-t border-[#edf1f3]"></span><span className="border-t border-[#edf1f3]"></span><span className="border-t border-[#edf1f3]"></span><span className="border-t border-[#edf1f3]"></span><span className="border-t border-[#edf1f3]"></span>
                    </div>
                    <div aria-hidden="true" className="absolute inset-0 grid grid-cols-20">
                    <div className="relative">
                        <span className="absolute top-[10%] left-1/2 h-[11%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[17%] h-[3%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[15%] left-1/2 h-[14%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[21%] h-[4%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[21%] left-1/2 h-[18%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[27%] h-[3%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[13%] left-1/2 h-[15%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[17%] h-[6%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[12%] left-1/2 h-[8%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[16%] h-[2%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[14%] left-1/2 h-[10%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[19%] h-[2%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[22%] left-1/2 h-[27%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[27%] h-[14%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[29%] left-1/2 h-[25%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[35%] h-[14%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[34%] left-1/2 h-[29%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[40%] h-[25%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[39%] left-1/2 h-[12%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[47%] h-[2%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[35%] left-1/2 h-[22%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[42%] h-[8%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[29%] left-1/2 h-[17%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[32%] h-[5%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[46%] left-1/2 h-[17%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[49%] h-[6%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[57%] left-1/2 h-[13%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[66%] h-[1%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[46%] left-1/2 h-[16%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[52%] h-[8%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[39%] left-1/2 h-[13%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[41%] h-[6%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[33%] left-1/2 h-[13%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[36%] h-[2%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[38%] left-1/2 h-[12%] w-px bg-[#f33e52] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[43%] h-[2%] min-h-px rounded-[1px] bg-[#f33e52]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[63%] left-1/2 h-[28%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[62%] h-[15%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    <div className="relative">
                        <span className="absolute top-[56%] left-1/2 h-[30%] w-px bg-[#2481fa] opacity-60"></span>
                        <span className="absolute inset-x-[15%] top-[67%] h-[19%] min-h-px rounded-[1px] bg-[#2481fa]"></span>
                    </div>
                    </div>
                </div>
                <div aria-hidden="true" className="-my-2 flex flex-col justify-between tabular-nums">
                    <span>785.37</span><span>775.68</span><span>765.99</span><span>756.30</span><span>746.61</span>
                </div>
                <div aria-hidden="true" className="col-start-1 mt-1 grid grid-cols-4 tabular-nums">
                    <span>10-06</span><span>10-13</span><span>10-20</span><span>10-27</span>
                </div>
                </div>
                <dl className="mt-5 grid grid-cols-2 items-center gap-x-3 gap-y-2 rounded-md bg-mint p-3 text-xs tabular-nums sm:grid-cols-4">
                <div><dt className="text-copy">가장 닮았던 과거</dt><dd className="mt-0.5 font-bold">2018.10.15</dd></div>
                <div className="flex flex-wrap gap-x-1 font-bold"><dt>유사도</dt><dd>0.721</dd></div>
                <div className="flex flex-wrap gap-x-1 font-bold text-down"><dt>이후 20거래일</dt><dd>−0.7%</dd></div>
                <div className="flex flex-wrap gap-x-1 font-bold text-down"><dt>최대낙폭</dt><dd>−5.9%</dd></div>
                </dl>
            </div>
            </div>
            <figcaption className="mt-4 text-center text-xs text-copy">분석 화면 예시 · 2026.11.02 기준 스냅샷</figcaption>
        </figure>
    )
}

export default Preview; 