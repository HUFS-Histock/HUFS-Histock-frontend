import { Link } from "react-router-dom";
import type { Analysis, Health, Methods } from "../../../lib/api";

type Props = { health: Health | null; methods: Methods | null; result: Analysis | null; failed: boolean };

const GUIDE = [
  ["spy", "SPY 분석 화면 열기"],
  ["chart", "일봉 차트 흐름 확인"],
  ["compare", "비슷했던 과거와 비교"],
  ["indicators", "AI 보조지표 읽기"],
] as const;

/** 홈 오른쪽 보조 영역: 실제 HISTOCK 분석 조건과 안내만 둔다(가짜 뉴스·지수·관심 종목 없음). */
export default function HomeAside({ health, methods, result, failed }: Props) {
  // 방식 설명·사례 수는 서버 값만 쓴다(λ 등 설정이 바뀌어도 화면이 따라간다).
  const waiting = failed ? "확인할 수 없음" : "확인 중";
  const methodText = methods ? methods.methods[methods.default] ?? methods.default : waiting;
  return (
    <aside className="portal-aside" aria-label="분석 안내">
      <section aria-labelledby="aside-facts">
        <h2 id="aside-facts">분석 개요</h2>
        <dl className="portal-facts">
          <dd>
            <span>분석 대상</span>
            <b>SPY · SPDR S&amp;P 500</b>
          </dd>
          <dd>
            <span>비교 구간</span>
            <b>기준일까지 20거래일</b>
          </dd>
          <dd>
            <span>결과 구간</span>
            <b>이후 20거래일</b>
          </dd>
          <dd>
            <span>기본 방식</span>
            <b data-testid="home-method">{methodText}</b>
          </dd>
          <dd>
            <span>사례 수</span>
            <b>{result ? `표시 상위 ${result.cases.length}개 · 위험 통계 ${result.risk.n_neighbors}개` : waiting}</b>
          </dd>
          <dd>
            <span>데이터</span>
            <b>일별 · 분할·배당 수정</b>
          </dd>
          <dd>
            <span>최신 데이터</span>
            <b>{health ? health.date_end : waiting}</b>
          </dd>
        </dl>
      </section>
      <section aria-labelledby="aside-guide">
        <h2 id="aside-guide">
          <Link to="/guide">
            이용 가이드 <span aria-hidden="true">›</span>
          </Link>
        </h2>
        <ol className="portal-list">
          {GUIDE.map(([id, text], i) => (
            <li key={id}>
              <Link to={`/guide#${id}`}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {text}
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="aside-method">
        <h2 id="aside-method">
          <Link to="/method">
            분석 방법 <span aria-hidden="true">›</span>
          </Link>
        </h2>
        <ul className="portal-list plain">
          <li>
            <b>유사도</b> 통계 요약(B2)과 CNN 패턴(E7) 점수를 함께 반영해 닮은 과거 구간을 찾습니다.
          </li>
          <li>
            <b>위험 지표</b> HAR-X 변동성 추정과, HAR-X·유사 사례를 결합한 급락 확률을 보여 줍니다.
          </li>
          <li>
            <b>지표 비교</b> VIX·금리·물가 등 시장 지표 8개의 현재·과거 차이를 표준화해 비교합니다.
          </li>
          <li>
            <b>미래 정보 차단</b> 이후 20거래일 결과가 기준일 전에 끝난 사례만 비교합니다.
          </li>
        </ul>
      </section>
    </aside>
  );
}
