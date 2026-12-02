import type { InfoType } from "./GuideDetail";

interface CardProps extends Omit<InfoType, "id">{}; 

const GuideStepCard = ({stepNumber, title, description, detail}: CardProps)=>{
    return (
        <section id="chart" className="scroll-mt-6 border-t border-line pt-7 sm:pt-8">
            <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.1fr] xl:gap-12">
                <div>
                    <p className="text-xs font-bold text-accent">{stepNumber}</p>
                    <h2 className="mt-2 text-xl leading-snug font-bold sm:text-2xl">{title}</h2>
                    <p className="mt-3 max-w-md leading-relaxed text-muted">{description}</p>
                </div>
                {detail}
            </div>
        </section>
    )
}

export default GuideStepCard; 