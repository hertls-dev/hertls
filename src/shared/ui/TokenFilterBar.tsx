interface TokenFilterCopy {
  searchPlaceholder: string;
  category: string;
  allCategories: string;
  modifiedOnly: string;
  issuesOnly: string;
  clear: string;
  results: string;
}

function formatCategory(value: string): string {
  return value
    .split('-')
    .map((part) => (part ? `${part[0].toUpperCase()}${part.slice(1)}` : part))
    .join(' ');
}

export function TokenFilterBar({
  query,
  onQueryChange,
  categories,
  category,
  onCategoryChange,
  modifiedOnly,
  onModifiedOnlyChange,
  issuesOnly,
  onIssuesOnlyChange,
  visibleCount,
  totalCount,
  copy
}: {
  query: string;
  onQueryChange: (value: string) => void;
  categories: string[];
  category: string;
  onCategoryChange: (value: string) => void;
  modifiedOnly: boolean;
  onModifiedOnlyChange: (value: boolean) => void;
  issuesOnly: boolean;
  onIssuesOnlyChange: (value: boolean) => void;
  visibleCount: number;
  totalCount: number;
  copy: TokenFilterCopy;
}) {
  const hasFilters = Boolean(query.trim()) || Boolean(category) || modifiedOnly || issuesOnly;

  function clearFilters(): void {
    onQueryChange('');
    onCategoryChange('');
    onModifiedOnlyChange(false);
    onIssuesOnlyChange(false);
  }

  return (
    <div className="token-filter" role="search">
      <div className="token-filter__primary">
        <label className="token-filter__search">
          <span className="sr-only">{copy.searchPlaceholder}</span>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="m10.25 10.25 3 3" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={copy.searchPlaceholder}
          />
        </label>

        <label className="token-filter__category">
          <span>{copy.category}</span>
          <select value={category} onChange={(event) => onCategoryChange(event.target.value)}>
            <option value="">{copy.allCategories}</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {formatCategory(item)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="token-filter__secondary">
        <div className="token-filter__toggles" role="group" aria-label={copy.results}>
          <label className={`filter-chip${modifiedOnly ? ' filter-chip--active' : ''}`}>
            <input
              type="checkbox"
              checked={modifiedOnly}
              onChange={(event) => onModifiedOnlyChange(event.target.checked)}
            />
            <span>{copy.modifiedOnly}</span>
          </label>
          <label className={`filter-chip${issuesOnly ? ' filter-chip--active filter-chip--issue' : ''}`}>
            <input
              type="checkbox"
              checked={issuesOnly}
              onChange={(event) => onIssuesOnlyChange(event.target.checked)}
            />
            <span>{copy.issuesOnly}</span>
          </label>
        </div>

        <div className="token-filter__results">
          <span aria-live="polite" aria-atomic="true">
            {visibleCount} / {totalCount} {copy.results}
          </span>
          {hasFilters ? (
            <button type="button" onClick={clearFilters}>
              {copy.clear}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
