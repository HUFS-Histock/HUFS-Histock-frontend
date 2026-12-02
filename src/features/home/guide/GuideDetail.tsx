import { step1Detail, step2Detail, step3Detail, step4Detail } from "./detail";
import GuideStepCard from "./GuideStepCard";

export interface InfoType {
    id: number; 
    stepNumber: string; 
    title: string; 
    description: string; 
    detail: React.DetailedReactHTMLElement<{className: string;}, HTMLElement>
}

const stepInfos: InfoType[] = [
    {
        id: 0,
        stepNumber: "STEP 01",
        title: "종목명이나 티커로 검색하세요",
        description: "상단 검색창에 종목명이나 티커를 입력하고 검색 결과에서 원하는 종목을 선택하세요. 미국 종목과 ETF를 탐색할 수 있습니다.",
        detail: step1Detail(),
    },
    {
        id: 1,
        stepNumber: "STEP 02",
        title: "차트의 범위와 표현을 바꿔보세요",
        description: "일·주·월 단위와 조회 기간을 선택하고, 캔들 또는 선 차트로 흐름을 확인하세요. 분석 기준일도 함께 확인해 주세요.",
        detail: step2Detail(),
    },
    {
        id: 2,
        stepNumber: "STEP 03",
        title: "비슷했던 과거와 나란히 비교하세요",
        description: "유사도가 높은 5개 사례에 마우스를 올리면 차트를 겹쳐 보고, 사례를 선택하면 현재와 과거를 좌우로 비교할 수 있습니다.",
        detail: step3Detail(),
    },
    {
        id: 3,
        stepNumber: "STEP 04",
        title: "보조지표에서 AI 분석을 켜보세요",
        description: "보조지표에서 AI 분석을 선택하면 변동성 추정, 급락 추정 확률, 유사 사례 수익률 범위를 함께 볼 수 있습니다.",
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
