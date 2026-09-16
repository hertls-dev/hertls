interface StepIntroProps {
  index: string;
  eyebrow: string;
  title: string;
  description: string;
}

export function StepIntro({ index, eyebrow, title, description }: StepIntroProps) {
  return (
    <header className="step-intro">
      <span className="step-intro__index" aria-hidden="true">{index}</span>
      <div>
        <p className="step-intro__eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </header>
  );
}
