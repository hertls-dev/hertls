import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { SectionCard } from '../../shared/ui/SectionCard';

export function BindingsManager({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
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
    </SectionCard>
  );
}
