import { Link } from "react-router-dom";
import type { Analysis, Health, Methods } from "../../../lib/api";
import type { TickersState } from "../../ticker/useTickers";
import { harxGroups, tickerRows } from "../shared/supportedTickers";

type Props = { health: Health | null; methods: Methods | null; result: Analysis | null; failed: boolean; tickers: TickersState };

/**
 * 이용 가이드 바로가기(가이드 5단계 중 자주 찾는 4단계, 번호는 이 목록의 순서).
 * 이전 링크와 같은 앵커를 쓴다: chart·compare·indicators는 같은 뜻의 단계, 종목 선택은 #ticker(이전 #spy도 같은 단계로 감).
 */
const GUIDE = [
  ["ticker", "종목 선택"],
  ["chart", "주가 차트와 조회 기간"],
  ["compare", "비슷했던 과거와 비교"],
  ["indicators", "위험 지표·데이터 상태"],
] as const;

/** 홈 오른쪽 보조 영역: 실제 HISTOCK 분석 조건과 안내만 둔다(가짜 뉴스·지수·관심 종목 없음). */
export default function HomeAside({ health, methods, result, failed, tickers }: Props) {
  // 방식 설명·사례 수는 서버 값만 쓴다(λ 등 설정이 바뀌어도 화면이 따라간다).
  const waiting = failed ? "확인할 수 없음" : "확인 중";
  const methodText = methods ? methods.methods[methods.default] ?? methods.default : waiting;
  // 지원 종목·HAR-X 입력 지수는 서버 목록을 따른다(목록 전에는 기본 종목만).
  const rows = tickerRows(tickers.list);
  return (
    <aside className="portal-aside" aria-label="분석 안내">
      <section aria-labelledby="aside-facts">
        <h2 id="aside-facts">분석 개요</h2>
        <dl className="portal-facts">
          <dd>
            <span>홈 분석</span>
            <b>SPY · SPDR S&amp;P 500</b>
          </dd>
          <dd>
            <span>지원 종목</span>
            <b data-testid="home-aside-tickers">
              {rows.map((t, i) => (
                <span key={t.ticker}>
                  {i > 0 && " · "}
                  <Link to={t.href}>{t.ticker}</Link>
                </span>
              ))}
            </b>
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
            <b>{health ? `SPY ${health.date_end}` : waiting}</b>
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
            <b>공통 CNN</b> SPY로 학습한 E7 CNN 하나를 모든 지원 종목이 함께 쓰고, 임베딩·검색 후보·위험 통계는 종목마다 따로 계산합니다.
          </li>
          <li>
            <b>유사도</b> 통계 요약(B2)과 CNN 패턴(E7) 점수를 함께 반영해 같은 종목의 닮은 과거 구간을 찾습니다.
          </li>
          <li>
            <b>이후 20거래일</b> 과거 사례가 기준일 뒤 실제로 어떻게 움직였는지 비교합니다. 현재의 이후 구간은 관측 전이면 비워 둡니다.
          </li>
          <li>
            <b>위험 지표</b> 종목별 HAR-X 변동성 추정({harxGroups(rows)} 입력)과, HAR-X·유사 사례를 결합한 급락 확률을 보여 줍니다.
          </li>
          <li>
            <b>데이터 신뢰성</b> 새 데이터는 검증을 통과해야 반영되고, 실패하면 갱신을 보류한 채 마지막 정상 데이터로 분석합니다.
          </li>
          <li>
            <b>미래 정보 차단</b> 이후 20거래일 결과가 기준일 전에 끝난 사례만 비교합니다.
          </li>
        </ul>
      </section>
    </aside>
  );
}
