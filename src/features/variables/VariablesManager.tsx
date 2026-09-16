import type { TokenLibrary, VariableCollection } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { formatVariableValue, isRgbaColor, rgbaToHex } from '../../lib/color';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { collectionElementId, variableElementId } from '../../lib/checkLocate';
import { preferredScrollBehavior } from '../../lib/motionPreference';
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

const WORKSPACE_IDS = {
  foundation: 'variables-foundation',
  semantic: 'variables-semantic',
  brand: 'variables-brand',
  component: 'variables-component',
  inspect: 'variables-inspect'
} as const;

function openWorkspace(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  if (target.tagName === 'DETAILS') target.setAttribute('open', '');
  target.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'start' });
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
  const workspace = copy.variables.workspace;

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
      <nav className="variable-workspace-nav" aria-label={workspace.navLabel}>
        <button type="button" aria-controls={WORKSPACE_IDS.foundation} onClick={() => openWorkspace(WORKSPACE_IDS.foundation)}>
          <span>01</span>
          <strong>{workspace.foundation}</strong>
          <small>{workspace.foundationMeta}</small>
        </button>
        <button type="button" aria-controls={WORKSPACE_IDS.semantic} onClick={() => openWorkspace(WORKSPACE_IDS.semantic)}>
          <span>02</span>
          <strong>{workspace.semantic}</strong>
          <small>{workspace.semanticMeta}</small>
        </button>
        <button type="button" aria-controls={WORKSPACE_IDS.brand} onClick={() => openWorkspace(WORKSPACE_IDS.brand)}>
          <span>03</span>
          <strong>{workspace.brand}</strong>
          <small>{workspace.brandMeta}</small>
        </button>
        <button type="button" aria-controls={WORKSPACE_IDS.component} onClick={() => openWorkspace(WORKSPACE_IDS.component)}>
          <span>04</span>
          <strong>{workspace.component}</strong>
          <small>{workspace.componentMeta}</small>
        </button>
        <button type="button" aria-controls={WORKSPACE_IDS.inspect} onClick={() => openWorkspace(WORKSPACE_IDS.inspect)}>
          <span>05</span>
          <strong>{workspace.inspect}</strong>
          <small>{workspace.inspectMeta}</small>
        </button>
      </nav>

      <div className="variable-workspaces">
        <Disclosure
          id={WORKSPACE_IDS.foundation}
          title={`01 · ${workspace.foundation}`}
          meta={workspace.foundationMeta}
          defaultOpen
        >
          <div className="variable-workspace">
            <PrimitiveSetupPanel
              library={library}
              onLibraryChange={onLibraryChange}
              copy={copy}
              colors={colors}
              onDirtyChange={(dirty) => onDirtyChange?.('primitives', dirty)}
            />
          </div>
        </Disclosure>

        <Disclosure id={WORKSPACE_IDS.semantic} title={`02 · ${workspace.semantic}`} meta={workspace.semanticMeta}>
          <div className="variable-workspace variable-workspace--stack">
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
          </div>
        </Disclosure>

        <Disclosure id={WORKSPACE_IDS.brand} title={`03 · ${workspace.brand}`} meta={workspace.brandMeta}>
          <div className="variable-workspace">
            <BrandSetupPanel
              library={library}
              onLibraryChange={onLibraryChange}
              copy={copy}
              onDirtyChange={(dirty) => onDirtyChange?.('brand-overlay', dirty)}
            />
          </div>
        </Disclosure>

        <Disclosure id={WORKSPACE_IDS.component} title={`04 · ${workspace.component}`} meta={workspace.componentMeta}>
          <div className="variable-workspace">
            <ComponentSetupPanel
              library={library}
              onLibraryChange={onLibraryChange}
              copy={copy}
              onDirtyChange={(dirty) => onDirtyChange?.('component', dirty)}
            />
          </div>
        </Disclosure>

        <Disclosure id={WORKSPACE_IDS.inspect} title={`05 · ${workspace.inspect}`} meta={workspace.inspectMeta}>
          <div className="variable-workspace variable-workspace--inspect">
            <LayerDiagram library={library} copy={copy} />

            <Disclosure title={copy.disclosure.coverage}>
              <SemanticComponentCoverage library={library} copy={copy} />
            </Disclosure>

            <Disclosure
              title={copy.disclosure.collections}
              meta={`${library.variables.collections.length} ${copy.variables.collectionCount}`}
            >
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
                            <span>
                              {collection.hiddenFromPublishing
                                ? copy.variables.table.hidden
                                : copy.variables.table.publishable}
                            </span>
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
                            <div
                              key={variable.id}
                              id={variableElementId(collection.name, variable.name)}
                              className="token-table__row"
                            >
                              <strong>{variable.name}</strong>
                              <span className="type-badge">{variable.resolvedType}</span>
                              <span className="scope-list">
                                {variable.scopes.length > 0 ? variable.scopes.join(', ') : copy.variables.table.none}
                              </span>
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
            </Disclosure>
          </div>
        </Disclosure>
      </div>
    </SectionCard>
  );
}
