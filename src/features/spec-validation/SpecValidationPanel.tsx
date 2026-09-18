import { useMemo, useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { describeCheckSubject, locateAndHighlight, resolveLocateTarget } from '../../lib/checkLocate';
import type { RuleSectionKey, RuleSeverity, VariableSpecCheck } from '../../lib/variableSpecRules';
import { Tabs as TabsPrimitive } from 'radix-ui';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type CheckFilter = 'attention' | RuleSeverity;

// The real component spec's Tag colors (`--color-status-*`), not shadcn's stock alert-style
// `destructive` — see badge.tsx.
const SEVERITY_BADGE_VARIANT: Record<RuleSeverity, 'danger' | 'warning' | 'info' | 'success'> = {
  error: 'danger',
  warning: 'warning',
  review: 'info',
  pass: 'success'
};

/**
 * Passing checks stay lazy. There can be thousands of them, and the designer only needs the
 * details when auditing a particular section. The disclosure therefore renders rows only after
 * it is opened instead of putting every successful assertion in the DOM on first paint.
 */
function PassingChecks({ checks, copy }: { checks: VariableSpecCheck[]; copy: AppCopy }) {
  const [open, setOpen] = useState(false);

  return (
    <Disclosure
      title={checks[0]?.section ?? copy.disclosure.showPassing}
      meta={`${checks.length} ${copy.disclosure.passing}`}
      tone="success"
      onToggle={setOpen}
    >
      {open
        ? checks.map((check) => (
            <article className="rule-item rule-item--pass" key={check.id}>
              <div className="rule-item__title-row">
                <strong>{check.title}</strong>
                <Badge variant="success">{copy.validation.severity.pass}</Badge>
              </div>
              <span>{check.detail}</span>
            </article>
          ))
        : null}
    </Disclosure>
  );
}

function resultLabel(template: string, shown: number, total: number): string {
  return template.replace('{shown}', String(shown)).replace('{total}', String(total));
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
  const attentionCount = errors + warnings + reviews;

  const [activeFilter, setActiveFilter] = useState<CheckFilter>('attention');
  const [query, setQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'all' | RuleSectionKey>('all');
  const [selectedCheckId, setSelectedCheckId] = useState<string | null>(
    () => checks.find((check) => check.severity !== 'pass')?.id ?? null
  );

  const sections = useMemo(
    () =>
      Array.from(
        new Map(
          checks.map((check) => [check.sectionKey, { key: check.sectionKey, label: check.section }] as const)
        ).values()
      ),
    [checks]
  );

  const baseChecks = useMemo(() => {
    if (activeFilter === 'attention') return checks.filter((check) => check.severity !== 'pass');
    return checks.filter((check) => check.severity === activeFilter);
  }, [activeFilter, checks]);

  const filteredChecks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return baseChecks.filter((check) => {
      const matchesSection = sectionFilter === 'all' || check.sectionKey === sectionFilter;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        `${check.title} ${check.detail} ${check.section}`.toLocaleLowerCase().includes(normalizedQuery);
      return matchesSection && matchesQuery;
    });
  }, [baseChecks, query, sectionFilter]);

  const groupedChecks = useMemo(() => {
    return sections
      .map((section) => ({
        section: section.label,
        sectionKey: section.key,
        checks: filteredChecks.filter((check) => check.sectionKey === section.key)
      }))
      .filter((group) => group.checks.length > 0);
  }, [filteredChecks, sections]);

  const selectedCheck =
    activeFilter === 'pass'
      ? null
      : filteredChecks.find((check) => check.id === selectedCheckId) ?? filteredChecks[0] ?? null;

  const hasFilters = query.trim().length > 0 || sectionFilter !== 'all';

  const summaryTabs: Array<{ id: CheckFilter; label: string; count: number; tone: string }> = [
    { id: 'attention', label: copy.validation.filters.attention, count: attentionCount, tone: 'attention' },
    { id: 'error', label: copy.validation.filters.blockers, count: errors, tone: 'danger' },
    { id: 'warning', label: copy.validation.filters.warnings, count: warnings, tone: 'warning' },
    { id: 'review', label: copy.validation.filters.reviews, count: reviews, tone: 'review' },
    { id: 'pass', label: copy.validation.filters.passed, count: passes, tone: 'success' }
  ];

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
        </div>
      }
    >
      <div className={errors > 0 ? 'verdict verdict--danger' : 'verdict verdict--success'} role="status">
        <strong>{errors > 0 ? `${errors} ${copy.validation.summary.errors}` : `0 ${copy.validation.summary.errors}`}</strong>
        <span>{copy.validation.subtitle}</span>
      </div>

      <TabsPrimitive.Root value={activeFilter} onValueChange={(value) => setActiveFilter(value as CheckFilter)}>
        <TabsPrimitive.List className="check-filter-tabs" aria-label={copy.validation.subtitle}>
          {summaryTabs.map((tab) => (
            <TabsPrimitive.Trigger
              value={tab.id}
              className={`check-filter-tab check-filter-tab--${tab.tone}${activeFilter === tab.id ? ' check-filter-tab--active' : ''}`}
              key={tab.id}
            >
              <span>{tab.label}</span>
              <strong>{tab.count}</strong>
            </TabsPrimitive.Trigger>
          ))}
        </TabsPrimitive.List>
      </TabsPrimitive.Root>

      <div className="check-toolbar">
        <label className="check-toolbar__search">
          <span className="sr-only">{copy.validation.filters.search}</span>
          <input
            type="search"
            value={query}
            placeholder={copy.validation.filters.searchPlaceholder}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>

        <label className="check-toolbar__section">
          <span className="sr-only">{copy.validation.filters.allSections}</span>
          <Select
            value={sectionFilter}
            onValueChange={(value) => setSectionFilter(value as 'all' | RuleSectionKey)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{copy.validation.filters.allSections}</SelectItem>
              {sections.map((section) => (
                <SelectItem value={section.key} key={section.key}>
                  {section.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

        <span className="check-toolbar__results" aria-live="polite">
          {resultLabel(copy.validation.filters.results, filteredChecks.length, baseChecks.length)}
        </span>

        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery('');
              setSectionFilter('all');
            }}
          >
            {copy.validation.filters.clear}
          </Button>
        ) : null}
      </div>

      {filteredChecks.length === 0 ? (
        <div className="check-empty-state">
          <strong role="status" aria-live="polite" aria-atomic="true">{copy.validation.filters.noResults}</strong>
          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery('');
                setSectionFilter('all');
              }}
            >
              {copy.validation.filters.clear}
            </Button>
          ) : null}
        </div>
      ) : activeFilter === 'pass' ? (
        <div className="check-passing-list">
          {groupedChecks.map((group) => (
            <PassingChecks checks={group.checks} copy={copy} key={group.sectionKey} />
          ))}
        </div>
      ) : (
        <div className="check-workbench">
          <div className="check-queue" role="group" aria-label={copy.validation.filters.attention}>
            {groupedChecks.map((group) => (
              <section className="check-queue__group" key={group.sectionKey}>
                <div className="check-queue__group-heading">
                  <h4>{group.section}</h4>
                  <span>{group.checks.length}</span>
                </div>

                <div className="check-queue__items">
                  {group.checks.map((check) => {
                    // Several rules share one generic title across every variable they flag (`No
                    // concrete values in names` × 5) — the subject disambiguates rows that would
                    // otherwise render as identical text in this dense, title-only list.
                    const subject = describeCheckSubject(check, library);
                    const label = subject && !check.title.includes(subject) ? `${check.title} — ${subject}` : check.title;
                    return (
                      <button
                        type="button"
                        className={`check-queue-item check-queue-item--${check.severity}${selectedCheck?.id === check.id ? ' check-queue-item--selected' : ''}`}
                        aria-pressed={selectedCheck?.id === check.id}
                        key={check.id}
                        onClick={() => setSelectedCheckId(check.id)}
                      >
                        <Badge variant={SEVERITY_BADGE_VARIANT[check.severity]} className="shrink-0">
                          {copy.validation.severity[check.severity]}
                        </Badge>
                        <strong>{label}</strong>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <aside className="check-detail">
            {selectedCheck ? (
              <>
                <div className="check-detail__header" role="status" aria-live="polite" aria-atomic="true">
                  <div>
                    <span className="check-detail__eyebrow">{copy.validation.detail.title}</span>
                    <h3>{selectedCheck.title}</h3>
                  </div>
                  <Badge variant={SEVERITY_BADGE_VARIANT[selectedCheck.severity]}>
                    {copy.validation.severity[selectedCheck.severity]}
                  </Badge>
                </div>

                <span className="check-detail__section">{selectedCheck.section}</span>

                <div className="check-detail__block">
                  <strong>{copy.validation.detail.what}</strong>
                  <p>{selectedCheck.detail}</p>
                </div>

                <div className="check-detail__block">
                  <strong>{copy.validation.detail.impact}</strong>
                  <p>{copy.validation.guidance[selectedCheck.sectionKey].impact}</p>
                </div>

                <div className="check-detail__block check-detail__block--fix">
                  <strong>{copy.validation.detail.fix}</strong>
                  <p>{copy.validation.guidance[selectedCheck.sectionKey].fix}</p>
                </div>

                <div className="check-detail__actions">
                  {selectedCheck.automated ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="justify-self-start"
                      onClick={() => locateAndHighlight(resolveLocateTarget(selectedCheck, library))}
                    >
                      {copy.validation.detail.locate}
                    </Button>
                  ) : (
                    <div className="check-detail__manual">
                      <strong>{copy.validation.detail.manual}</strong>
                      <span>{copy.validation.detail.manualHint}</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="check-detail__empty">{copy.validation.detail.empty}</div>
            )}
          </aside>
        </div>
      )}
    </SectionCard>
  );
}
