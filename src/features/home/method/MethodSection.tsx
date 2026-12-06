import type { ReactNode } from "react";

/** 분석 방법 페이지의 번호 붙은 절 목록(목차와 본문이 같은 순서·앵커를 쓴다). */
export const METHOD_SECTIONS = [
  ["method-prep", "데이터·전처리"],
  ["method-b2", "B2 통계 요약"],
  ["method-cnn", "E7 CNN"],
  ["method-hybrid", "하이브리드 유사도"],
  ["method-multi", "다중 종목 구조"],
  ["method-risk", "HAR-X·위험 추정"],
  ["method-after", "이후 20거래일"],
  ["method-research", "Phase 14 연구"],
  ["method-validity", "신뢰성·타당성"],
] as const;

type Props = { n: number; title: string; note?: ReactNode; lead?: ReactNode; children: ReactNode };

/** 번호 붙은 절(1~9): 기존 portal-section 모양에 번호와 앵커만 더한다. */
export function MethodSection({ n, title, note, lead, children }: Props) {
  const id = METHOD_SECTIONS[n - 1][0];
  return (
    <section id={id} className="portal-section method-section" aria-labelledby={`${id}-title`} data-testid={`method-sec-${n}`}>
      <div className="portal-section-head">
        <h2 id={`${id}-title`}>
          <span className="method-no" aria-hidden="true">
            {String(n).padStart(2, "0")}
          </span>
          {title}
        </h2>
        {note && <small>{note}</small>}
      </div>
      {lead && <p className="portal-lead">{lead}</p>}
      {children}
    </section>
  );
}
