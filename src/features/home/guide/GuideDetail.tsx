import { step1Detail, step2Detail, step3Detail, step4Detail } from "./detail";
import GuideStepCard from "./GuideStepCard";

export interface InfoType {
    id: string;
    stepNumber: string; 
    title: string; 
    description: string; 
    detail: React.DetailedReactHTMLElement<{className: string;}, HTMLElement>
}

const stepInfos: InfoType[] = [
    {
        id: "spy",
        stepNumber: "STEP 01",
        title: "SPY 분석 화면을 열어보세요",
        description: "히스톡의 분석 대상은 S&P 500을 추종하는 미국 ETF SPY입니다. 서비스에 들어가면 SPY 차트와 분석 기준일을 볼 수 있습니다.",
        detail: step1Detail(),
    },
    {
        id: "chart",
        stepNumber: "STEP 02",
        title: "일봉 기준으로 차트 흐름을 확인하세요",
        description: "시세가 제공되면 20·60·120거래일 범위와 캔들·선 표시를 선택할 수 있습니다. 시세를 제공하지 않는 구간은 시작값을 100으로 맞춘 누적 수익률 선으로 표시합니다.",
        detail: step2Detail(),
    },
    {
        id: "compare",
        stepNumber: "STEP 03",
        title: "비슷했던 과거와 나란히 비교하세요",
        description: "보조지표에서 ‘차트에 AI 분석 추가’를 누르면 유사 사례가 최대 5개 표시됩니다. 사례에 마우스를 올리거나 키보드로 포커스하면 겹쳐 보고, 선택하면 과거와 현재를 나란히 비교할 수 있습니다.",
        detail: step3Detail(),
    },
    {
        id: "indicators",
        stepNumber: "STEP 04",
        title: "보조지표에서 AI 분석을 켜보세요",
        description: "보조지표에서 변동성 추정, 급락 추정 확률, 수익률 범위를 골라 ‘차트에 AI 분석 추가’를 누르세요. 차트 아래에서 선택한 지표와 계산 근거를 확인할 수 있습니다.",
        detail: step4Detail(),
    },
];


const GuideDetail = ()=>{
    return (
        <div className="min-w-0 space-y-7 sm:space-y-8">
            {stepInfos.map((info)=>{
                return <GuideStepCard key={info.id} {...info}/>
            })}
        </div>
    )
}

export default GuideDetail; 
