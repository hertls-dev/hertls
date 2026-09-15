import { useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { locateAndHighlight, resolveLocateTarget } from '../../lib/checkLocate';
import type { VariableSpecCheck } from '../../lib/variableSpecRules';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';

/**
 * The passing checks, built only when someone asks to see them.
 *
 * Almost every one of the gate's ~7,500 checks passes, and a passing check is by definition the
 * one nobody needs to read — that is why they are collapsed. But `<details>` keeps its children
 * mounted either way, so all of them were in the DOM from first paint: 32,000 elements to say
 * nothing is wrong. Each section keeps its own open state, so opening one does not build the
 * rest.
 */
function PassingChecks({ checks, copy }: { checks: VariableSpecCheck[]; copy: AppCopy }) {
  const [open, setOpen] = useState(false);

  return (
    <Disclosure
      title={copy.disclosure.showPassing}
      meta={`${checks.length} ${copy.disclosure.passing}`}
      tone="success"
      onToggle={setOpen}
    >
      {open
        ? checks.map((check) => (
            <article className="rule-item rule-item--pass" key={check.id}>
              <div className="rule-item__title-row">
                <strong>{check.title}</strong>
              </div>
              <span>{check.detail}</span>
            </article>
          ))
        : null}
    </Disclosure>
  );
}

export function SpecValidationPanel({
  checks,
  copy,
  library
}: {
  checks: VariableSpecCheck[];
  copy: AppCopy;
  library: TokenLibrary;
}) {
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
      <div className={errors > 0 ? 'verdict verdict--danger' : 'verdict verdict--success'} role="status">
        <strong>{errors > 0 ? `${errors} ${copy.validation.summary.errors}` : copy.disclosure.clear}</strong>
        <span>{copy.validation.subtitle}</span>
      </div>

      <div className="rule-list rule-list--grouped">
        {sections.map((section) => {
          const inSection = checks.filter((check) => check.section === section);
          const attention = inSection.filter((check) => check.severity !== 'pass');
          const passing = inSection.filter((check) => check.severity === 'pass');

          return (
            <section className="checklist-section" key={section}>
              <h4>
                {section}
                <span className={attention.length > 0 ? 'count-pill count-pill--warning' : 'count-pill count-pill--success'}>
                  {attention.length > 0
                    ? `${attention.length} ${copy.disclosure.needsAttention}`
                    : `${passing.length} ${copy.disclosure.passing}`}
                </span>
              </h4>

              {attention.map((check) => (
                <article className={`rule-item rule-item--${check.severity}`} key={check.id}>
                  <div className="rule-item__title-row">
                    <strong>{check.title}</strong>
                    <span className={`severity-pill severity-pill--${check.severity}`}>
                      {copy.validation.severity[check.severity]}
                    </span>
                  </div>
                  <span>{check.detail}</span>
                  {/* Manual review items are not computed from any single field — nothing to
                      point at, so no Locate button rather than a fake one. */}
                  {check.automated ? (
                    <button
                      type="button"
                      className="rule-item__locate"
                      onClick={() => locateAndHighlight(resolveLocateTarget(check, library))}
                    >
                      {copy.validation.locate}
                    </button>
                  ) : null}
                </article>
              ))}

              {passing.length > 0 ? <PassingChecks checks={passing} copy={copy} /> : null}
            </section>
          );
        })}
      </div>
    </SectionCard>
  );
}
