import type { TokenLibrary, VariableCollection } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { formatVariableValue, isRgbaColor, rgbaToHex } from '../../lib/color';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { collectionElementId, variableElementId } from '../../lib/checkLocate';
import { BrandSetupPanel } from './BrandSetupPanel';
import type { SystemColorInput } from './ColorRampGenerator';
import { ComponentSetupPanel } from './ComponentSetupPanel';
import { LayerDiagram } from './LayerDiagram';
import { PrimitiveSetupPanel } from './PrimitiveSetupPanel';
import { SemanticComponentCoverage } from './SemanticComponentCoverage';
import { SemanticSetupPanel } from './SemanticSetupPanel';
import { SpacingSetupPanel } from './SpacingSetupPanel';

function getCollectionSummary(collection: VariableCollection): string {
  return `${collection.variables.length} variables · ${collection.modes.map((mode) => mode.name).join(' / ')}`;
}

function formatCodeSyntax(collection: VariableCollection, variableName: string): string {
  const variable = collection.variables.find((item) => item.name === variableName);
  const web = variable?.codeSyntax?.find((item) => item.platform === 'WEB');
  return web?.value ?? '—';
}

export function VariablesManager({
  library,
  onLibraryChange,
  copy,
  colors,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  colors: SystemColorInput[];
  onDirtyChange?: (panelId: string, dirty: boolean) => void;
}) {
  return (
    <SectionCard
      title={copy.variables.title}
      description={copy.variables.description}
      aside={
        <span className="count-pill">
          {library.variables.collections.length} {copy.variables.collectionCount}
        </span>
      }
    >
      <LayerDiagram library={library} copy={copy} />

      <PrimitiveSetupPanel
        library={library}
        onLibraryChange={onLibraryChange}
        copy={copy}
        colors={colors}
        onDirtyChange={(dirty) => onDirtyChange?.('primitives', dirty)}
      />
      <SemanticSetupPanel
        library={library}
        onLibraryChange={onLibraryChange}
        copy={copy}
        onDirtyChange={(dirty) => onDirtyChange?.('semantic', dirty)}
      />
      <SpacingSetupPanel
        library={library}
        onLibraryChange={onLibraryChange}
        copy={copy}
        onDirtyChange={(dirty) => onDirtyChange?.('spacing', dirty)}
      />
      <BrandSetupPanel
        library={library}
        onLibraryChange={onLibraryChange}
        copy={copy}
        onDirtyChange={(dirty) => onDirtyChange?.('brand-overlay', dirty)}
      />
      <ComponentSetupPanel
        library={library}
        onLibraryChange={onLibraryChange}
        copy={copy}
        onDirtyChange={(dirty) => onDirtyChange?.('component', dirty)}
      />
      <Disclosure title={copy.disclosure.coverage}>
        <SemanticComponentCoverage library={library} copy={copy} />
      </Disclosure>

      <div className="collection-list">
        {[...library.variables.collections]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((collection) => (
            <article key={collection.id} id={collectionElementId(collection.name)} className="collection-card">
              <div className="collection-card__title">
                <div>
                  <h3>{collection.name}</h3>
                  <span>{getCollectionSummary(collection)}</span>
                  <div className="meta-line">
                    <span>{collection.role}</span>
                    <span>{collection.hiddenFromPublishing ? copy.variables.table.hidden : copy.variables.table.publishable}</span>
                    <span>{collection.allowedConsumer}</span>
                  </div>
                </div>
                <div className="mode-pills">
                  {collection.modes.map((mode) => (
                    <span key={mode.id}>{mode.name}</span>
                  ))}
                </div>
              </div>
              <Disclosure
                title={copy.disclosure.variables}
                meta={`${collection.variables.length} ${copy.disclosure.variables}`}
              >
              <div className="token-table token-table--extended">
                <div className="token-table__row token-table__row--head">
                  <span>{copy.variables.table.variable}</span>
                  <span>{copy.variables.table.type}</span>
                  <span>{copy.variables.table.scopes}</span>
                  <span>{copy.variables.table.webSyntax}</span>
                  <span>{copy.variables.table.modeValues}</span>
                </div>
                {collection.variables.map((variable) => (
                  <div key={variable.id} id={variableElementId(collection.name, variable.name)} className="token-table__row">
                    <strong>{variable.name}</strong>
                    <span className="type-badge">{variable.resolvedType}</span>
                    <span className="scope-list">{variable.scopes.length > 0 ? variable.scopes.join(', ') : copy.variables.table.none}</span>
                    <code>{formatCodeSyntax(collection, variable.name)}</code>
                    <div className="value-list">
                      {Object.entries(variable.valuesByMode).map(([modeId, value]) => (
                        <span key={modeId} className="value-chip">
                          {isRgbaColor(value) ? <i style={{ background: rgbaToHex(value) }} /> : null}
                          {modeId}: {formatVariableValue(value)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              </Disclosure>
            </article>
          ))}
      </div>
    </SectionCard>
  );
}
