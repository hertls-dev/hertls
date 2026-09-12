import type { ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}

export function SectionCard({ title, description, aside, children }: SectionCardProps) {
  return (
    <section className="section-card">
      <header className="section-card__header">
        <div>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {aside ? <div className="section-card__aside">{aside}</div> : null}
      </header>
      {children}
    </section>
  );
}
