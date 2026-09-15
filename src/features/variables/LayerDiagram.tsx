import type { TokenLibrary, VariableCollectionRole } from '../../domain/types';
import type { AppCopy } from '../../i18n';

const LAYER_ORDER: VariableCollectionRole[] = ['THEME', 'SCALE', 'SEMANTIC', 'BRAND', 'COMPONENT'];

const LAYER_LABEL: Record<VariableCollectionRole, string> = {
  THEME: 'Theme',
  SCALE: 'Scale',
  SEMANTIC: 'Semantic',
  BRAND: 'Brand',
  COMPONENT: 'Component'
};

/**
 * The five layers as a picture, not a paragraph. `policy-strip` said "Source of truth: FIGMA"
 * and "Scopes required" in five text spans nobody stopped to read; this shows the same
 * architecture as boxes a reader's eye can follow left to right, sized by what is actually in
 * the library rather than by what the spec says should be there.
 */
export function LayerDiagram({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  return (
    <div className="layer-diagram">
      <div className="layer-diagram__row" role="img" aria-label={copy.variables.diagram.ariaLabel}>
        {LAYER_ORDER.map((role, index) => {
          const collection = library.variables.collections.find((candidate) => candidate.role === role);
          return (
            <div className="layer-diagram__step" key={role}>
              {index > 0 ? (
                <span className="layer-diagram__arrow" aria-hidden="true">
                  →
                </span>
              ) : null}
              <div className={`layer-diagram__box layer-diagram__box--${collection ? 'present' : 'absent'}`}>
                <strong>{collection?.name ?? LAYER_LABEL[role]}</strong>
                {collection ? (
                  <>
                    <span>{collection.modes.map((mode) => mode.name).join(' / ')}</span>
                    <span>
                      {collection.variables.length} {copy.disclosure.variables}
                    </span>
                  </>
                ) : (
                  <span>{copy.variables.diagram.notCreated}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="layer-diagram__caption">{copy.variables.diagram.aliasHint}</p>
      <div className="layer-diagram__legend">
        <span>{copy.variables.policy.sourceOfTruth}: {library.variables.creationPolicy.sourceOfTruth}</span>
        <span>{copy.variables.policy.scopesRequired}</span>
        <span>{copy.variables.policy.codeSyntaxRequired}</span>
      </div>
    </div>
  );
}
