import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';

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
    <div className="token-filter">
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
          <Select
            value={category === '' ? '__all__' : category}
            onValueChange={(value) => onCategoryChange(value === '__all__' ? '' : value)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{copy.allCategories}</SelectItem>
              {categories.map((item) => (
                <SelectItem key={item} value={item}>
                  {formatCategory(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>

      <div className="token-filter__secondary">
        <div className="token-filter__toggles" role="group" aria-label={copy.results}>
          <Toggle variant="outline" pressed={modifiedOnly} onPressedChange={onModifiedOnlyChange}>
            {copy.modifiedOnly}
          </Toggle>
          <Toggle variant="outline" pressed={issuesOnly} onPressedChange={onIssuesOnlyChange}>
            {copy.issuesOnly}
          </Toggle>
        </div>

        <div className="token-filter__results">
          <span aria-live="polite" aria-atomic="true">
            {visibleCount} / {totalCount} {copy.results}
          </span>
          {hasFilters ? (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              {copy.clear}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
