import { useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';

/**
 * Every binding, listed flat with no Disclosure, used to mean hundreds of rows in the DOM the
 * moment this panel mounted — the same "build it whether or not anyone looks" cost the
 * collection tables and the Spec Gate's passing checks were fixed for earlier. This is the one
 * place that treatment had not reached yet.
 */
export function BindingsManager({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  const [open, setOpen] = useState(false);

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
          <div className="binding-table">
            <div className="binding-table__row binding-table__row--head">
              <span>{copy.bindings.table.style}</span>
              <span>{copy.bindings.table.property}</span>
              <span>{copy.bindings.table.variable}</span>
              <span>{copy.bindings.table.note}</span>
            </div>
            {library.bindings.map((binding) => (
              <div className="binding-table__row" key={binding.id}>
                <strong>
                  {binding.styleKind} · {binding.styleName}
                </strong>
                <span>{binding.property}</span>
                <span>
                  {binding.collectionName}/{binding.variableName}
                </span>
                <small>{binding.note}</small>
              </div>
            ))}
          </div>
        ) : null}
      </Disclosure>
    </SectionCard>
  );
}
