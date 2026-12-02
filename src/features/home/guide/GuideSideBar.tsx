import { Link } from "react-router-dom";

const GuideSideBar = ()=>{
    return (
        <aside>
            <nav className="rounded-lg bg-panel p-4 lg:sticky lg:top-6 lg:bg-transparent lg:p-0" aria-label="가이드 목차">
                <p className="mb-2 text-sm font-bold">이용 가이드</p>
                <ol className="grid grid-cols-2 gap-1 lg:grid-cols-1">
                <li><a className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-mint hover:text-accent focus-visible:bg-mint" href="#search">01 종목 찾기</a></li>
                <li><a className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-mint hover:text-accent focus-visible:bg-mint" href="#chart">02 차트 살펴보기</a></li>
                <li><a className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-mint hover:text-accent focus-visible:bg-mint" href="#compare">03 과거 비교하기</a></li>
                <li><a className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-mint hover:text-accent focus-visible:bg-mint" href="#indicators">04 보조지표 읽기</a></li>
                </ol>
                <div className="mt-4 border-t border-line pt-4 lg:mt-5">
                <p className="text-xs text-muted">숫자의 의미가 궁금하다면</p>
                <Link className="mt-1 inline-flex py-1 text-sm font-bold text-accent hover:underline" to="/method">분석 방법 살펴보기</Link>
                </div>
            </nav>
        </aside>
    )
}

export default GuideSideBar; 