import { Link } from "react-router-dom";

const Footer = ()=>{
    return (
        <footer className="bg-panel">
            <div className="mx-auto w-[90%] max-w-348 grid gap-x-8 gap-y-5 py-8 sm:grid-cols-[1fr_auto] sm:py-9">
            <div>
                <Link className="text-xl font-bold tracking-tight" to="/">HISTOCK</Link>
                <p className="mt-2 text-sm text-muted">과거의 시장에서, 투자의 힌트를 찾다</p>
            </div>
            <p className="col-start-1 text-xs leading-relaxed text-muted">본 서비스의 분석 정보는 투자 조언이 아니며, 투자 판단과 책임은 투자자 본인에게 있습니다.</p>
            <small className="text-xs text-muted sm:text-right">© HISTOCK</small>
            </div>
        </footer>
    )
}

export default Footer; 