import type { ReactNode } from 'react';

interface DisclosureProps {
  title: string;
  /** Shown on the summary row so the section can be judged without opening it. */
  meta?: ReactNode;
  /** Sections that need attention open themselves; bulk reference material stays shut. */
  defaultOpen?: boolean;
  tone?: 'default' | 'danger' | 'warning' | 'success';
  children: ReactNode;
}

/**
 * Native disclosure, no state. Every panel on this page renders its full contents — the
 * spec gate alone is ~2500 rows — so the page was one unreadable scroll. Collapsing is
 * presentation, and `<details>` gives it for free: keyboard operable, findable by the
 * browser's own in-page search, and it survives re-render without a store.
 */
export function Disclosure({ title, meta, defaultOpen = false, tone = 'default', children }: DisclosureProps) {
  return (
    <details className={`disclosure disclosure--${tone}`} open={defaultOpen}>
      <summary className="disclosure__summary">
        <span className="disclosure__chevron" aria-hidden="true" />
        <span className="disclosure__title">{title}</span>
        {meta ? <span className="disclosure__meta">{meta}</span> : null}
      </summary>
      <div className="disclosure__body">{children}</div>
    </details>
  );
}
