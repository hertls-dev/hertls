import { useDeferredValue, useMemo, useState } from 'react';
import type { FigmaStyleKind, TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { getBindingStatus } from '../../lib/styleBindingStatus';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { TokenFilterBar } from '../../shared/ui/TokenFilterBar';

const STYLE_KINDS: FigmaStyleKind[] = ['PAINT', 'TEXT', 'EFFECT', 'GRID'];

/**
 * Bindings are an inspection surface rather than another authoring form: Styles setup owns the
 * generated relationships. This browser keeps the full binding data intact while making it easy
 * to isolate a style family, a broken target, or one exact property without reading hundreds of
 * rows at once.
 */
export function BindingsManager({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);

  const visibleBindings = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();
    return library.bindings.filter((binding) => {
      const status = getBindingStatus(library, binding);
      const searchable = [
        binding.styleKind,
        binding.styleName,
        binding.property,
        binding.collectionName,
        binding.variableName,
        binding.note ?? ''
      ]
        .join(' ')
        .toLowerCase();

      return (
        (!normalizedQuery || searchable.includes(normalizedQuery)) &&
        (!kind || binding.styleKind === kind) &&
        (!missingOnly || status.missing) &&
        (!issuesOnly || status.issue)
      );
    });
  }, [deferredQuery, issuesOnly, kind, library, missingOnly]);

  // Derived, not synced through an effect: when a filter hides the selected row the first
  // visible one stands in, and the stored id is left alone so clearing the filter brings the
  // original selection back.
  const selected =
    visibleBindings.find((binding) => binding.id === selectedId) ?? visibleBindings[0] ?? null;
  const selectedStatus = selected ? getBindingStatus(library, selected) : null;

  return (
    <SectionCard
      title={copy.bindings.title}
      description={copy.bindings.description}
      aside={
        <span className="count-pill">
          {library.bindings.length} {copy.bindings.count}
        </span>
      }
    >
      <Disclosure title={copy.bindings.show} meta={`${library.bindings.length} ${copy.bindings.count}`} onToggle={setOpen}>
        {open ? (
          <div className="binding-browser">
            <TokenFilterBar
              query={query}
              onQueryChange={setQuery}
              categories={STYLE_KINDS}
              category={kind}
              onCategoryChange={setKind}
              modifiedOnly={missingOnly}
              onModifiedOnlyChange={setMissingOnly}
              issuesOnly={issuesOnly}
              onIssuesOnlyChange={setIssuesOnly}
              visibleCount={visibleBindings.length}
              totalCount={library.bindings.length}
              copy={copy.bindings.browser}
            />

            {visibleBindings.length > 0 ? (
              <div className="binding-browser__layout">
                <div className="binding-table binding-table--compact" role="list" aria-label={copy.bindings.show}>
                  <div className="binding-table__row binding-table__row--head" aria-hidden="true">
                    <span>{copy.bindings.table.style}</span>
                    <span>{copy.bindings.table.property}</span>
                    <span>{copy.bindings.table.variable}</span>
                  </div>
                  {visibleBindings.map((binding) => {
                    const status = getBindingStatus(library, binding);
                    const active = binding.id === selected?.id;
                    return (
                      <button
                        type="button"
                        className={`binding-table__row binding-table__row--selectable${active ? ' binding-table__row--active' : ''}${status.issue ? ' binding-table__row--issue' : ''}`}
                        key={binding.id}
                        onClick={() => setSelectedId(binding.id)}
                        aria-pressed={active}
                        role="listitem"
                      >
                        <strong>
                          <span className="binding-kind">{binding.styleKind}</span>
                          <span>{binding.styleName}</span>
                        </strong>
                        <span>{binding.property}</span>
                        <span className="binding-target">
                          <span>{binding.collectionName}/{binding.variableName}</span>
                          {status.missing ? (
                            <span className="token-state token-state--issue">{copy.bindings.browser.missing}</span>
                          ) : status.issue ? (
                            <span className="token-state token-state--issue">{copy.bindings.browser.issue}</span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <aside className="binding-inspector" aria-live="polite">
                  {selected && selectedStatus ? (
                    <>
                      <div className="binding-inspector__heading">
                        <span className="eyebrow">{copy.bindings.details.eyebrow}</span>
                        <h3>{selected.styleName}</h3>
                        <span
                          className={`token-state ${selectedStatus.issue ? 'token-state--issue' : 'token-state--valid'}`}
                        >
                          {selectedStatus.missing
                            ? copy.bindings.browser.missing
                            : selectedStatus.issue
                              ? copy.bindings.browser.issue
                              : copy.bindings.browser.valid}
                        </span>
                      </div>
                      <dl className="binding-inspector__list">
                        <div>
                          <dt>{copy.bindings.table.style}</dt>
                          <dd>{selected.styleKind}</dd>
                        </div>
                        <div>
                          <dt>{copy.bindings.table.property}</dt>
                          <dd>{selected.property}</dd>
                        </div>
                        <div>
                          <dt>{copy.bindings.table.variable}</dt>
                          <dd>{selected.collectionName}/{selected.variableName}</dd>
                        </div>
                        {selected.note ? (
                          <div>
                            <dt>{copy.bindings.table.note}</dt>
                            <dd>{selected.note}</dd>
                          </div>
                        ) : null}
                      </dl>
                    </>
                  ) : (
                    <div className="token-filter-empty">
                      <strong>{copy.bindings.details.emptyTitle}</strong>
                      <span>{copy.bindings.details.emptyDescription}</span>
                    </div>
                  )}
                </aside>
              </div>
            ) : (
              <div className="token-filter-empty">
                <strong>{copy.bindings.browser.emptyTitle}</strong>
                <span>{copy.bindings.browser.emptyDescription}</span>
              </div>
            )}
          </div>
        ) : null}
      </Disclosure>
    </SectionCard>
  );
}
