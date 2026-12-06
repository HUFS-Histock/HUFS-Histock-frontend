import { Link } from "react-router-dom";
import { GUIDE_STEPS, stepNo } from "./guideSteps";

const GuideSideBar = () => {
  return (
    <aside>
      <nav className="portal-toc" aria-label="가이드 목차">
        <b>목차</b>
        <ol>
          {GUIDE_STEPS.map(({ id, toc }, i) => (
            <li key={id}>
              <a href={`#${id}`}>
                <span>{stepNo(i)}</span>
                {toc}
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
