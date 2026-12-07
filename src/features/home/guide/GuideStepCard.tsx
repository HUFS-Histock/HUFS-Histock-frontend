import type { ReactNode } from "react";

export interface InfoType {
  id: string;
  stepNumber: string;
  title: string;
  description: ReactNode;
  detail: ReactNode;
  /** 예전 주소(/guide#spy 등)가 이 단계로 오도록 남기는 앵커. */
  aliases?: readonly string[];
}

const GuideStepCard = ({ id, stepNumber, title, description, detail, aliases = [] }: InfoType) => {
  return (
    <section id={id} className="portal-step" aria-labelledby={`${id}-title`}>
      <div>
        {aliases.map((alias) => (
          <span key={alias} id={alias} className="guide-alias" aria-hidden="true" />
        ))}
        <p className="portal-step-number">{stepNumber}</p>
        <h2 id={`${id}-title`}>{title}</h2>
        <div className="guide-desc">{description}</div>
      </div>
      {detail}
    </section>
  );
};

export default GuideStepCard;
