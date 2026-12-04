import type { ReactNode } from "react";

export interface InfoType {
  id: string;
  stepNumber: string;
  title: string;
  description: string;
  detail: ReactNode;
}

const GuideStepCard = ({ id, stepNumber, title, description, detail }: InfoType) => {
  return (
    <section id={id} className="portal-step" aria-labelledby={`${id}-title`}>
      <div>
        <p className="portal-step-number">{stepNumber}</p>
        <h2 id={`${id}-title`}>{title}</h2>
        <p>{description}</p>
      </div>
      {detail}
    </section>
  );
};

export default GuideStepCard;
