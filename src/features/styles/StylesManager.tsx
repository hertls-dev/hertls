import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { FigmaStyleKind, StyleDefinition, TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { rgbaToHex } from '../../lib/color';
import { styleElementId } from '../../lib/checkLocate';
import { getStyleStatus } from '../../lib/styleBindingStatus';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { TokenFilterBar } from '../../shared/ui/TokenFilterBar';
import { StylesSetupPanel } from './StylesSetupPanel';

const STYLE_KINDS: FigmaStyleKind[] = ['PAINT', 'TEXT', 'EFFECT', 'GRID'];

function styleSummary(style: StyleDefinition): string {
  if (style.kind === 'PAINT') return style.description ?? '';
  if (style.kind === 'TEXT') {
    return `${style.fontFamily} ${style.fontStyle} · ${style.fontSize}/${style.lineHeight}`;
  }
  if (style.kind === 'EFFECT') return `${style.effect.type} · radius ${style.effect.radius}`;
  return `${style.layoutGrid.pattern} · ${style.layoutGrid.count ?? 1} tracks`;
}

function styleMarker(style: StyleDefinition) {
  if (style.kind === 'PAINT') {
    return (
      <span
        className="paint-dot"
        style={{ background: style.color ? rgbaToHex(style.color) : 'var(--color-primary-9)' }}
        aria-hidden="true"
      />
    );
  }
  if (style.kind === 'TEXT') return <span className="text-dot" aria-hidden="true">T</span>;
  if (style.kind === 'EFFECT') return <span className="effect-dot" aria-hidden="true" />;
  return <span className="grid-dot" aria-hidden="true">#</span>;
}

export function StylesManager({
  library,
  onLibraryChange,
  copy,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  onDirtyChange?: (panelId: string, dirty: boolean) => void;
}) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [boundOnly, setBoundOnly] = useState(false);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const styles = useMemo<StyleDefinition[]>(
    () => [...library.styles.paint, ...library.styles.text, ...library.styles.effect, ...library.styles.grid],
    [library]
  );
  const styleCount = styles.length;

  const visibleStyles = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();
    return styles.filter((style) => {
      const status = getStyleStatus(library, style.kind, style.name);
      const searchable = `${style.kind} ${style.name} ${styleSummary(style)}`.toLowerCase();
      return (
        (!normalizedQuery || searchable.includes(normalizedQuery)) &&
        (!kind || style.kind === kind) &&
        (!boundOnly || status.bindingCount > 0) &&
        (!issuesOnly || status.issue)
      );
    });
  }, [boundOnly, deferredQuery, issuesOnly, kind, library, styles]);

  const visibleByKind = useMemo(
    () =>
      STYLE_KINDS.map((styleKind) => ({
        kind: styleKind,
        styles: visibleStyles.filter((style) => style.kind === styleKind)
      })).filter((group) => group.styles.length > 0),
    [visibleStyles]
  );

  useEffect(() => {
    function revealStyle(event: Event): void {
      const elementId = (event as CustomEvent<{ elementId?: string }>).detail?.elementId;
      if (!elementId?.startsWith('style::')) return;
      setQuery('');
      setKind('');
      setBoundOnly(false);
      setIssuesOnly(false);
    }

    window.addEventListener('hertls:reveal-style', revealStyle);
    return () => window.removeEventListener('hertls:reveal-style', revealStyle);
  }, []);

  function kindTitle(styleKind: FigmaStyleKind): string {
    if (styleKind === 'PAINT') return copy.styles.paint;
    if (styleKind === 'TEXT') return copy.styles.text;
    if (styleKind === 'EFFECT') return copy.styles.effect;
    return copy.styles.grid;
  }

  return (
    <SectionCard
      title={copy.styles.title}
      description={copy.styles.description}
      aside={
        <span className="count-pill">
          {styleCount} {copy.styles.count}
        </span>
      }
    >
      <StylesSetupPanel
        library={library}
        onLibraryChange={onLibraryChange}
        copy={copy}
        onDirtyChange={(dirty) => onDirtyChange?.('styles-setup', dirty)}
      />

      <Disclosure title={copy.styles.show} meta={`${styleCount} ${copy.styles.count}`}>
        <div className="style-browser">
          <TokenFilterBar
            query={query}
            onQueryChange={setQuery}
            categories={STYLE_KINDS}
            category={kind}
            onCategoryChange={setKind}
            modifiedOnly={boundOnly}
            onModifiedOnlyChange={setBoundOnly}
            issuesOnly={issuesOnly}
            onIssuesOnlyChange={setIssuesOnly}
            visibleCount={visibleStyles.length}
            totalCount={styleCount}
            copy={copy.styles.browser}
          />

          {visibleStyles.length > 0 ? (
            <div className={`style-grid${visibleByKind.length === 4 ? ' style-grid--four' : ''}`}>
              {visibleByKind.map((group) => (
                <div className="style-column" key={group.kind}>
                  <div className="style-column__heading">
                    <h3>{kindTitle(group.kind)}</h3>
                    <span>{group.styles.length}</span>
                  </div>
                  {group.styles.map((style) => {
                    const status = getStyleStatus(library, style.kind, style.name);
                    return (
                      <article
                        className={`style-item${status.issue ? ' style-item--issue' : ''}`}
                        key={style.id}
                        id={styleElementId(style.kind, style.name)}
                      >
                        {styleMarker(style)}
                        <div className="style-item__copy">
                          <strong>{style.name}</strong>
                          <small>{styleSummary(style)}</small>
                          <span className="style-item__states">
                            {style.kind !== 'GRID' ? (
                              <span className="token-state token-state--bound">
                                {copy.styles.browser.bindingCount.replace('{count}', String(status.bindingCount))}
                              </span>
                            ) : (
                              <span className="token-state token-state--neutral">{copy.styles.browser.gridUnbound}</span>
                            )}
                            {status.issue ? (
                              <span className="token-state token-state--issue">{copy.styles.browser.issue}</span>
                            ) : null}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="token-filter-empty">
              <strong>{copy.styles.browser.emptyTitle}</strong>
              <span>{copy.styles.browser.emptyDescription}</span>
            </div>
          )}
        </div>
      </Disclosure>
    </SectionCard>
  );
}
