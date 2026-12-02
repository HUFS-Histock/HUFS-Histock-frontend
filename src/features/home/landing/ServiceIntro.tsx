interface CardInfoType {
    id: number; 
    title: string; 
    description: string[]; 
}

const cardInfos: CardInfoType[] = [
    {
        id: 0, 
        title: "SPY의 시장 흐름을 확인하고",
        description: ["분석 기준일까지 20거래일의", "누적 수익률 흐름을 살펴보세요."],
    }, 

    {
        id: 1, 
        title: "지금과 닮은 과거를 비교하고", 
        description: ["비슷한 흐름을 보였던 과거의 시장을", "현재 차트와 나란히 살펴보세요."], 
    }, 

    {
        id: 2, 
        title: "수익률과 리스크를 함께 확인해요", 
        description: ["유사 사례의 수익률과 함께", "변동성과 최대낙폭을 확인하세요."], 
    }
]

const ServiceIntro =()=>{
    return (
        <section className="mx-auto w-[90%] max-w-348 py-10 sm:py-13 lg:pb-16">
            <h2 className="text-2xl leading-snug font-bold tracking-tight sm:text-[1.875rem]">복잡한 시장을, 더 넓은 맥락으로</h2>
            <p className="mt-2 text-muted">히스톡에서 이렇게 살펴보세요.</p>
            <div className="home-features mt-7 grid gap-6 sm:mt-9 md:grid-cols-3 lg:gap-10">
                {cardInfos.map((info)=>{
                    const [firstLine, secondLine] = info.description;
                    return (
                        <div key={info.id} className="border-t border-line pt-5">
                            <h3 className="text-lg font-bold sm:text-xl">{info.title}</h3>
                            <p className="mt-2 leading-relaxed text-muted">{firstLine}<br />{secondLine}</p>
                        </div>
                    )
                })}
            </div>
        </section>
    )
}

export default ServiceIntro; 
