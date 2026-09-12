import type { TokenLibrary } from '../../domain/types';
import type { AppCopy, Language } from '../../i18n';
import { validateVariableSpec } from '../../lib/variableSpecRules';
import { SectionCard } from '../../shared/ui/SectionCard';

export function SpecValidationPanel({ library, language, copy }: { library: TokenLibrary; language: Language; copy: AppCopy }) {
  const checks = validateVariableSpec(library, language);
  const errors = checks.filter((check) => check.severity === 'error').length;
  const warnings = checks.filter((check) => check.severity === 'warning').length;
  const reviews = checks.filter((check) => check.severity === 'review').length;
  const passes = checks.filter((check) => check.severity === 'pass').length;
  const sections = Array.from(new Set(checks.map((check) => check.section)));

  return (
    <SectionCard
      title={copy.validation.title}
      description={copy.validation.description}
      aside={
        <div className="check-summary" aria-label={copy.validation.subtitle}>
          <span className={errors > 0 ? 'count-pill count-pill--danger' : 'count-pill count-pill--success'}>
            {errors} {copy.validation.summary.errors}
          </span>
          <span className="count-pill count-pill--warning">
            {warnings} {copy.validation.summary.warnings}
          </span>
          <span className="count-pill count-pill--review">
            {reviews} {copy.validation.summary.reviews}
          </span>
          <span className="count-pill count-pill--success">
            {passes} {copy.validation.summary.passes}
          </span>
        </div>
      }
    >
      <div className="checklist-heading">
        <h3>{copy.validation.subtitle}</h3>
      </div>
      <div className="rule-list rule-list--grouped">
        {sections.map((section) => (
          <section className="checklist-section" key={section}>
            <h4>{section}</h4>
            {checks
              .filter((check) => check.section === section)
              .map((check) => (
                <article className={`rule-item rule-item--${check.severity}`} key={check.id}>
                  <div className="rule-item__title-row">
                    <strong>{check.title}</strong>
                    <span className={`severity-pill severity-pill--${check.severity}`}>
                      {copy.validation.severity[check.severity]}
                    </span>
                  </div>
                  <span>{check.detail}</span>
                </article>
              ))}
          </section>
        ))}
      </div>
    </SectionCard>
  );
}
