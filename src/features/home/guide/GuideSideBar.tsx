import { Link } from "react-router-dom";

const STEPS = [
  ["spy", "01", "SPY 확인하기"],
  ["chart", "02", "차트 살펴보기"],
  ["compare", "03", "과거 비교하기"],
  ["indicators", "04", "보조지표 읽기"],
] as const;

const GuideSideBar = () => {
  return (
    <aside>
      <nav className="portal-toc" aria-label="가이드 목차">
        <b>목차</b>
        <ol>
          {STEPS.map(([id, n, text]) => (
            <li key={id}>
              <a href={`#${id}`}>
                <span>{n}</span>
                {text}
              </a>
            </li>
          ))}
        </ol>
        <p>
          숫자의 의미가 궁금하다면 <Link to="/method">분석 방법 살펴보기</Link>
        </p>
      </nav>
    </aside>
  );
};

export default GuideSideBar;
