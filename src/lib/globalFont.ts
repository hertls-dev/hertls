import type { StyleVariableBinding, TokenLibrary } from '../domain/types';
import { SEMANTIC_TYPEFACE_DEFINITIONS } from '../features/variables/SemanticSetupPanel';

/**
 * Pushes the chosen typeface through to the text styles.
 *
 * The variable alone would be inert: Figma shows a style's own fontName in the right panel, so
 * without a fontFamily binding the global font would exist as a token nobody reads. Each text
 * style therefore gets the literal (what Figma falls back to) *and* a binding to the variable
 * (what actually drives it).
 */

const BINDING_PROPERTY = 'fontFamily';
const SEMANTIC_COLLECTION = 'Semantic';

function bindingIdFor(styleName: string): string {
  return `bind-${styleName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-font-family`;
}

export function applyGlobalFont(library: TokenLibrary, fontFamily: string): TokenLibrary {
  const family = fontFamily.trim();
  if (family === '') return library;

  const text = library.styles.text.map((style) => ({ ...style, fontFamily: family }));

  const existing = new Set(
    library.bindings
      .filter((binding) => binding.styleKind === 'TEXT' && binding.property === BINDING_PROPERTY)
      .map((binding) => binding.styleName)
  );

  const added: StyleVariableBinding[] = text
    .filter((style) => !existing.has(style.name))
    .map((style) => ({
      id: bindingIdFor(style.name),
      styleKind: 'TEXT',
      styleName: style.name,
      property: BINDING_PROPERTY,
      collectionName: SEMANTIC_COLLECTION,
      variableName: SEMANTIC_TYPEFACE_DEFINITIONS[0].name,
      note: 'Text styles bind to the semantic role, never to a primitive — the same rule the paint styles follow.'
    }));

  return {
    ...library,
    styles: { ...library.styles, text },
    bindings: [...library.bindings, ...added]
  };
}
