import type {
  EffectStyleDefinition,
  PaintStyleDefinition,
  RgbaColor,
  StyleVariableBinding,
  TextStyleDefinition,
  TokenLibrary,
  VariableModeValue
} from '../domain/types';
import { isRgbaColor } from './color';
import { findCollection } from './derive';

/**
 * The styles layer, derived from the roles instead of hand-written.
 *
 * Every other layer in this system is generated from a decision a designer made: Theme from the
 * seeds, Semantic from the alias map, Component from the component map. Styles were the one
 * exception — a fixed list in the starter fixture, which is how the library ended up publishing
 * paint styles for 17 of its 79 semantic colour roles, with no rule saying which 17. The set
 * could not track the roles because nothing connected them.
 *
 * It turns out none of it needed inventing. A paint style is a name and a binding to a colour
 * role. A text style is a size role plus the line-height role that shares its key. An effect
 * style is an elevation blur plus the shadow colour that shares its key. All three fall out of
 * the Semantic collection, so all three are computed here rather than stored.
 *
 * Grid styles are the exception that stays an exception: Figma exposes no binding API for them,
 * so there is nothing to derive and they are left exactly as the library holds them.
 */

const SEMANTIC = 'Semantic';

/**
 * Follow a role down to the literal underneath it.
 *
 * A semantic role is an alias by construction — that is the architecture's whole rule — so
 * reading `valuesByMode` directly gets an alias object, never a number or a colour. A style's
 * literal is its fallback: Figma shows it when the binding cannot resolve, and a literal that
 * has drifted from its own token silently wins in the UI. So it has to be the resolved value,
 * not a default.
 */
function resolveLiteral(library: TokenLibrary, collectionName: string, variableName: string, modeIndex = 0): VariableModeValue | undefined {
  const collection = library.variables.collections.find((candidate) => candidate.name === collectionName);
  const variable = collection?.variables.find((candidate) => candidate.name === variableName);
  const mode = collection?.modes[modeIndex];
  if (!variable || !mode) return undefined;

  const value = variable.valuesByMode[mode.id];
  if (typeof value === 'object' && value !== null && 'type' in value && value.type === 'VARIABLE_ALIAS') {
    return resolveLiteral(library, value.collectionName, value.variableName, modeIndex);
  }
  return value;
}

function resolveNumber(library: TokenLibrary, variableName: string): number | undefined {
  const value = resolveLiteral(library, SEMANTIC, variableName);
  return typeof value === 'number' ? value : undefined;
}

function resolveRgba(library: TokenLibrary, variableName: string): RgbaColor | undefined {
  const value = resolveLiteral(library, SEMANTIC, variableName);
  return isRgbaColor(value) ? value : undefined;
}

/**
 * Shadow colours belong to the effect styles, which bind them as `effects[0].color`. Giving them
 * a paint style as well would publish the same value twice under two names, and the second one
 * would invite someone to fill a rectangle with a shadow.
 */
const PAINT_EXCLUDED_PREFIX = 'color/shadow/';

/** `color/action/primary/bg` -> `Color/Action/Primary/Bg`, the casing Figma's picker groups on. */
function toStyleName(variableName: string): string {
  return variableName
    .split('/')
    .map((segment) =>
      segment
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    )
    .join('/');
}

function toId(prefix: string, name: string): string {
  return `${prefix}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

/** The first path segment after `color/`: surface, content, border, action, status… */
export function colorRoleFamily(variableName: string): string {
  return variableName.split('/')[1] ?? 'other';
}

export interface GeneratedStyles {
  paint: PaintStyleDefinition[];
  text: TextStyleDefinition[];
  effect: EffectStyleDefinition[];
  bindings: StyleVariableBinding[];
}

/** Every colour-role family the Semantic collection actually carries, in the order it holds them. */
export function listColorFamilies(library: TokenLibrary): Array<{ family: string; roles: string[] }> {
  const semantic = findCollection(library, 'SEMANTIC');
  if (!semantic) return [];

  const families = new Map<string, string[]>();
  for (const variable of semantic.variables) {
    if (variable.resolvedType !== 'COLOR') continue;
    if (variable.name.startsWith(PAINT_EXCLUDED_PREFIX)) continue;
    const family = colorRoleFamily(variable.name);
    families.set(family, [...(families.get(family) ?? []), variable.name]);
  }

  return [...families.entries()].map(([family, roles]) => ({ family, roles }));
}

function paintStyles(library: TokenLibrary, families: string[]): { styles: PaintStyleDefinition[]; bindings: StyleVariableBinding[] } {
  const wanted = new Set(families);
  const styles: PaintStyleDefinition[] = [];
  const bindings: StyleVariableBinding[] = [];

  for (const { family, roles } of listColorFamilies(library)) {
    if (!wanted.has(family)) continue;
    for (const role of roles) {
      const name = toStyleName(role);
      styles.push({
        id: toId('paint', name),
        kind: 'PAINT',
        name,
        description: `Right-panel paint style bound to ${role}.`
      });
      bindings.push({
        id: toId('bind-paint', name),
        styleKind: 'PAINT',
        styleName: name,
        property: 'paints[0].color',
        collectionName: SEMANTIC,
        variableName: role,
        note: 'Paint styles bind to the semantic role, never to a primitive.'
      });
    }
  }

  return { styles, bindings };
}

/** `font-size/body/md` -> `Typography/Body/M`, the name the shipped text styles already use. */
const SIZE_SUFFIX_NAMES: Record<string, string> = { sm: 'S', md: 'M', lg: 'L' };

function textStyles(library: TokenLibrary, fontFamily: string): { styles: TextStyleDefinition[]; bindings: StyleVariableBinding[] } {
  const semantic = findCollection(library, 'SEMANTIC');
  if (!semantic) return { styles: [], bindings: [] };

  const styles: TextStyleDefinition[] = [];
  const bindings: StyleVariableBinding[] = [];

  for (const variable of semantic.variables) {
    if (!variable.name.startsWith('font-size/')) continue;
    const [, group, step] = variable.name.split('/');
    const lineHeightRole = `line-height/${group}/${step}`;
    // A size with no matching line height is not a text style, it is half of one. Skipping it
    // is what keeps a generated style from shipping a line height Figma had to invent.
    if (!semantic.variables.some((candidate) => candidate.name === lineHeightRole)) continue;

    const name = `Typography/${group.charAt(0).toUpperCase()}${group.slice(1)}/${SIZE_SUFFIX_NAMES[step] ?? step.toUpperCase()}`;
    styles.push({
      id: toId('text', name),
      kind: 'TEXT',
      name,
      description: 'Type ramp style. Size and line height bind to Spacing; family and weight stay in the Text Style.',
      fontFamily,
      // Figma matches a style by its exact name, and the family's own naming wins: Poppins ships
      // "SemiBold", not "Semi Bold", so a plausible-looking guess silently leaves every heading
      // on whatever typeface it already had. These are the weights the library shipped and the
      // plugin has actually imported.
      fontStyle: group === 'body' ? 'Regular' : 'Bold',
      // The literal is what Figma falls back to; the binding below is what drives it.
      fontSize: resolveNumber(library, variable.name) ?? 16,
      lineHeight: resolveNumber(library, lineHeightRole) ?? 24,
      letterSpacing: group === 'display' ? (DISPLAY_LETTER_SPACING[step] ?? 0) : 0
    });

    for (const [property, role] of [
      ['fontSize', variable.name],
      ['lineHeight', lineHeightRole]
    ] as const) {
      bindings.push({
        id: toId(`bind-text-${property.toLowerCase()}`, name),
        styleKind: 'TEXT',
        styleName: name,
        property,
        collectionName: SEMANTIC,
        variableName: role,
        note: 'Text styles bind to the semantic role, never to a primitive.'
      });
    }
  }

  return { styles, bindings };
}

/**
 * The geometry each elevation shadow is drawn with — the values the library shipped, not values
 * that looked about right.
 *
 * Only the radius is a token; offset and spread are not, so generating them meant carrying them
 * here. Inventing a plausible table instead is how the first version halved the offsets on the
 * two lowest levels and dropped every spread, changes nothing measured and nobody asked for.
 * Offset doubles by level and spread is half of it, negative, which is what keeps a large shadow
 * from bleeding past the surface casting it.
 */
const ELEVATION_GEOMETRY: Record<string, { x: number; y: number; spread: number }> = {
  raised: { x: 0, y: 2, spread: -1 },
  sticky: { x: 0, y: 4, spread: -2 },
  overlay: { x: 0, y: 8, spread: -4 },
  modal: { x: 0, y: 16, spread: -8 }
};

/**
 * Display type is set tighter than body type — the larger the size, the more the default
 * tracking shows as slack. Not a token either, and not a default: generating it as zero left
 * 72px headlines visibly loose.
 */
const DISPLAY_LETTER_SPACING: Record<string, number> = { sm: -0.5, md: -1, lg: -1.5 };

function effectStyles(library: TokenLibrary): { styles: EffectStyleDefinition[]; bindings: StyleVariableBinding[] } {
  const semantic = findCollection(library, 'SEMANTIC');
  if (!semantic) return { styles: [], bindings: [] };

  const styles: EffectStyleDefinition[] = [];
  const bindings: StyleVariableBinding[] = [];

  for (const variable of semantic.variables) {
    if (!variable.name.startsWith('blur/elevation/')) continue;
    const step = variable.name.split('/')[2];
    const shadowRole = `color/shadow/${step}`;
    // Same rule as the text styles: a blur with no shadow colour is not an effect style.
    if (!semantic.variables.some((candidate) => candidate.name === shadowRole)) continue;

    const name = `Effect/Elevation/${step.charAt(0).toUpperCase()}${step.slice(1)}`;
    const geometry = ELEVATION_GEOMETRY[step] ?? { x: 0, y: 2, spread: -1 };

    styles.push({
      id: toId('effect', name),
      kind: 'EFFECT',
      name,
      description: `Elevation shadow. Radius binds to ${variable.name}, colour to ${shadowRole}.`,
      effect: {
        type: 'DROP_SHADOW',
        radius: resolveNumber(library, variable.name) ?? 8,
        color: resolveRgba(library, shadowRole),
        offset: { x: geometry.x, y: geometry.y },
        spread: geometry.spread
      }
    });

    for (const [property, role] of [
      ['effects[0].radius', variable.name],
      ['effects[0].color', shadowRole]
    ] as const) {
      bindings.push({
        id: toId(`bind-effect-${property.includes('radius') ? 'radius' : 'color'}`, name),
        styleKind: 'EFFECT',
        styleName: name,
        property,
        collectionName: SEMANTIC,
        variableName: role,
        note: 'Effect styles bind radius and colour to semantic roles, never to primitives.'
      });
    }
  }

  return { styles, bindings };
}

export function generateStyles(library: TokenLibrary, families: string[], fontFamily: string): GeneratedStyles {
  const paint = paintStyles(library, families);
  const text = textStyles(library, fontFamily);
  const effect = effectStyles(library);

  return {
    paint: paint.styles,
    text: text.styles,
    effect: effect.styles,
    bindings: [...paint.bindings, ...text.bindings, ...effect.bindings]
  };
}

/**
 * Replace the derived styles and their bindings, and only those.
 *
 * Grid styles survive untouched because nothing derives them. So does any binding pointing at a
 * grid style — there should never be one, and the Spec Gate is the place that says so; silently
 * dropping it here would hide the very thing the gate exists to report.
 */
export function applyGeneratedStyles(library: TokenLibrary, generated: GeneratedStyles): TokenLibrary {
  const derivedKinds = new Set(['PAINT', 'TEXT', 'EFFECT']);
  return {
    ...library,
    styles: {
      ...library.styles,
      paint: generated.paint,
      text: generated.text,
      effect: generated.effect
    },
    bindings: [
      ...library.bindings.filter((binding) => !derivedKinds.has(binding.styleKind)),
      ...generated.bindings
    ]
  };
}
