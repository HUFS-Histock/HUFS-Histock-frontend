import type { ReactNode } from "react";
import { METHOD_SECTIONS } from "./methodSections";

type Props = { n: number; title: string; note?: ReactNode; lead?: ReactNode; children: ReactNode };

/** 번호 붙은 절(1~5): 기존 portal-section 모양에 번호와 앵커만 더한다. */
export function MethodSection({ n, title, note, lead, children }: Props) {
  const { id, aliases = [] } = METHOD_SECTIONS[n - 1];
  return (
    <section id={id} className="portal-section method-section" aria-labelledby={`${id}-title`} data-testid={`method-sec-${n}`}>
      {aliases.map((alias) => (
        <span key={alias} id={alias} className="guide-alias" aria-hidden="true" />
      ))}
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
