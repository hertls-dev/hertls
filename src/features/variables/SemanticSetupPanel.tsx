import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { DesignVariable, FigmaVariableScope, TokenLibrary, VariableCollection, VariableModeValue } from '../../domain/types';
import { asAlias, findVariableValue } from '../../lib/derive';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { TokenFilterBar } from '../../shared/ui/TokenFilterBar';
import { TokenSelect } from '../../shared/ui/TokenSelect';
import { Button } from '@/components/ui/button';
import {
  findIconSet,
  ICON_FAMILY_ROLE,
  iconFamilyVariable,
  type IconLibrarySelection
} from './IconLibraryEditor';

interface SemanticTokenDefinition {
  name: string;
  description: string;
  scopes: FigmaVariableScope[];
  /** One step name, valid in both themes: the scale carries the theme, not the mapping. */
  target: string;
  /**
   * Which collection the aliases point at. Brand-carrying roles resolve through Brand so a
   * product swap re-hues them; everything else goes straight to Primitives.
   */
  source?: 'Theme' | 'Scale' | 'Brand';
}

const DEFAULT_SEMANTIC_SOURCE = 'Theme';

export const SEMANTIC_COLOR_DEFINITIONS: SemanticTokenDefinition[] = [
  {
    name: 'color/surface/default',
    description: 'Default page surface.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/1'
  },
  {
    name: 'color/surface/raised',
    description: 'Raised cards and floating surfaces.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/1'
  },
  {
    name: 'color/surface/sunken',
    description: 'Inset and recessed surfaces.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/2'
  },
  {
    name: 'color/surface/overlay',
    description: 'Overlay and scrim surface.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/12'
  },
  {
    name: 'color/surface/brand',
    description: 'Subtle branded surface for selected or highlighted regions.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    source: 'Brand',
    target: 'brand/surface/subtle'
  },
  {
    name: 'color/surface/danger',
    description: 'Subtle danger surface for destructive zones.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/danger/2'
  },
  {
    name: 'color/content/primary',
    description: 'Primary body text and icons.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/12'
  },
  {
    name: 'color/content/secondary',
    description: 'Secondary text and icons.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/11'
  },
  {
    name: 'color/content/disabled',
    description: 'Disabled text and icons.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/6'
  },
  {
    name: 'color/content/placeholder',
    description: 'Input placeholders and empty-state helper text.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/7'
  },
  {
    name: 'color/content/inverse',
    description: 'Foreground on inverse or dark surfaces.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/1'
  },
  {
    name: 'color/content/link',
    description: 'Inline links.',
    scopes: ['TEXT_FILL'],
    source: 'Brand',
    target: 'brand/content/link'
  },
  {
    name: 'color/border/subtle',
    description: 'Low-emphasis dividers.',
    scopes: ['STROKE_COLOR'],
    target: 'color/neutral/6'
  },
  {
    name: 'color/border/default',
    description: 'Default component border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/neutral/7'
  },
  {
    name: 'color/border/strong',
    description: 'High-emphasis border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/neutral/8'
  },
  {
    name: 'color/border/disabled',
    description: 'Disabled component border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/neutral/4'
  },
  {
    name: 'color/border/focus',
    description: 'Focus ring color.',
    scopes: ['STROKE_COLOR'],
    source: 'Brand',
    target: 'brand/border/focus'
  },
  {
    name: 'color/action/primary/bg',
    description: 'Primary solid action background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    source: 'Brand',
    target: 'brand/action/primary/bg'
  },
  {
    name: 'color/action/primary/fg',
    description: 'Foreground paired with primary action background.',
    scopes: ['TEXT_FILL'],
    source: 'Brand',
    target: 'brand/action/primary/fg'
  },
  {
    name: 'color/action/primary/hover',
    description: 'Primary action hover background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    source: 'Brand',
    target: 'brand/action/primary/hover'
  },
  {
    name: 'color/action/primary/pressed',
    description: 'Primary action pressed background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    source: 'Brand',
    target: 'brand/action/primary/pressed'
  },
  {
    name: 'color/action/primary/disabled',
    description: 'Primary action disabled background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/4'
  },
  {
    name: 'color/action/secondary/bg',
    description: 'Secondary action background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/3'
  },
  {
    name: 'color/action/secondary/fg',
    description: 'Foreground paired with secondary action background.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/12'
  },
  {
    name: 'color/action/secondary/hover',
    description: 'Secondary action hover background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/4'
  },
  {
    name: 'color/action/secondary/pressed',
    description: 'Secondary action pressed background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/5'
  },
  {
    name: 'color/action/secondary/disabled',
    description: 'Secondary action disabled background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/3'
  },
  {
    name: 'color/action/ghost/bg',
    description: 'Transparent or subtle ghost action background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/1'
  },
  {
    name: 'color/action/ghost/fg',
    description: 'Ghost action foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/primary/11'
  },
  {
    name: 'color/action/ghost/hover',
    description: 'Ghost action hover background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/primary/2'
  },
  {
    name: 'color/action/ghost/pressed',
    description: 'Ghost action pressed background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/primary/3'
  },
  {
    name: 'color/action/ghost/disabled',
    description: 'Ghost action disabled background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/1'
  },
  {
    name: 'color/action/danger/bg',
    description: 'Destructive action background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/danger/9'
  },
  {
    name: 'color/action/danger/fg',
    description: 'Foreground paired with danger action background.',
    scopes: ['TEXT_FILL'],
    target: 'color/danger/on-9'
  },
  {
    name: 'color/action/danger/hover',
    description: 'Destructive action hover background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/danger/10'
  },
  {
    name: 'color/action/danger/pressed',
    description: 'Destructive action pressed background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/danger/11'
  },
  {
    name: 'color/action/danger/disabled',
    description: 'Destructive action disabled background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/4'
  },
  {
    name: 'color/selection/bg',
    description: 'Selected item or active navigation background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/primary/3'
  },
  {
    name: 'color/selection/fg',
    description: 'Foreground paired with selected background.',
    scopes: ['TEXT_FILL'],
    target: 'color/primary/11'
  },
  {
    name: 'color/input/bg',
    description: 'Text field, select and textarea background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/1'
  },
  {
    name: 'color/input/fg',
    description: 'Input value foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/12'
  },
  {
    name: 'color/input/placeholder',
    description: 'Input placeholder foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/7'
  },
  {
    name: 'color/input/border',
    description: 'Default input border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/neutral/7'
  },
  {
    name: 'color/input/focus',
    description: 'Focused input border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/primary/9'
  },
  {
    name: 'color/input/error',
    description: 'Invalid input border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/danger/9'
  },
  {
    name: 'color/input/disabled-bg',
    description: 'Disabled input background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/3'
  },
  {
    name: 'color/input/disabled-fg',
    description: 'Disabled input foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/6'
  },
  {
    name: 'color/status/neutral/bg',
    description: 'Neutral badge, tag and notice background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/neutral/3'
  },
  {
    name: 'color/status/neutral/fg',
    description: 'Neutral badge, tag and notice foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/neutral/11'
  },
  {
    name: 'color/status/neutral/border',
    description: 'Neutral badge, tag and notice border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/neutral/7'
  },
  {
    name: 'color/status/success/bg',
    description: 'Success status background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/success/3'
  },
  {
    name: 'color/status/success/fg',
    description: 'Success status foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/success/11'
  },
  {
    name: 'color/status/success/border',
    description: 'Success status border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/success/7'
  },
  {
    name: 'color/status/warning/bg',
    description: 'Warning status background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/warning/3'
  },
  {
    name: 'color/status/warning/fg',
    description: 'Warning status foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/warning/11'
  },
  {
    name: 'color/status/warning/border',
    description: 'Warning status border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/warning/7'
  },
  {
    name: 'color/status/danger/bg',
    description: 'Danger status background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/danger/3'
  },
  {
    name: 'color/status/danger/fg',
    description: 'Danger status foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/danger/11'
  },
  {
    name: 'color/status/danger/border',
    description: 'Danger status border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/danger/7'
  },
  {
    name: 'color/status/info/bg',
    description: 'Info status background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/info/3'
  },
  {
    name: 'color/status/info/fg',
    description: 'Info status foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/info/11'
  },
  {
    name: 'color/status/info/border',
    description: 'Info status border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/info/7'
  },
  {
    name: 'color/status/featured/bg',
    description: 'Featured or highlighted status background.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/accent/3'
  },
  {
    name: 'color/status/featured/fg',
    description: 'Featured or highlighted status foreground.',
    scopes: ['TEXT_FILL'],
    target: 'color/accent/11'
  },
  {
    name: 'color/status/featured/border',
    description: 'Featured or highlighted status border.',
    scopes: ['STROKE_COLOR'],
    target: 'color/accent/7'
  },
  {
    name: 'color/surface/accent',
    description: 'Accent surface for product moments that must not compete with primary actions.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/accent/2'
  },
  {
    name: 'color/content/accent',
    description: 'Accent foreground paired with accent surfaces.',
    scopes: ['TEXT_FILL'],
    target: 'color/accent/11'
  },
  {
    name: 'color/border/accent',
    description: 'Accent border and divider.',
    scopes: ['STROKE_COLOR'],
    target: 'color/accent/7'
  },
  {
    name: 'color/brand/secondary/bg',
    description: 'Second brand hue as a solid background. Only meaningful when the brand truly has two hues.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/secondary-brand/9'
  },
  {
    name: 'color/brand/secondary/fg',
    description: 'Foreground measured to sit on the second brand background.',
    scopes: ['TEXT_FILL'],
    target: 'color/secondary-brand/on-9'
  },
  {
    name: 'color/brand/secondary/subtle',
    description: 'Subtle second-brand surface for banners and marketing blocks.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL'],
    target: 'color/secondary-brand/2'
  },
  {
    name: 'color/shadow/raised',
    description: 'Shadow colour for cards and raised panels.',
    scopes: ['EFFECT_COLOR'],
    target: 'color/neutral-alpha/2'
  },
  {
    name: 'color/shadow/sticky',
    description: 'Shadow colour for sticky headers and toolbars.',
    scopes: ['EFFECT_COLOR'],
    target: 'color/neutral-alpha/3'
  },
  {
    name: 'color/shadow/overlay',
    description: 'Shadow colour for popovers, dropdowns and tooltips.',
    scopes: ['EFFECT_COLOR'],
    target: 'color/neutral-alpha/4'
  },
  {
    name: 'color/shadow/modal',
    description: 'Shadow colour for modals and drawers.',
    scopes: ['EFFECT_COLOR'],
    target: 'color/neutral-alpha/5'
  },
  {
    name: 'color/shadow/hairline',
    description: 'Lowest wash, used for inset hairlines and pressed overlays.',
    scopes: ['EFFECT_COLOR'],
    target: 'color/neutral-alpha/1'
  },
  // Each series takes step 9 of its own ramp — the solid fill — so the eight are siblings
  // rather than a ladder. Pointing them at steps 9, 7 and 5 of one ramp, which is what this
  // did, told a reader the series were ordered and made them merge at small sizes.
  {
    name: 'color/chart/series-1',
    description: 'First data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-1/9'
  },
  {
    name: 'color/chart/series-2',
    description: 'Second data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-2/9'
  },
  {
    name: 'color/chart/series-3',
    description: 'Third data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-3/9'
  },
  {
    name: 'color/chart/series-4',
    description: 'Fourth data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-4/9'
  },
  {
    name: 'color/chart/series-5',
    description: 'Fifth data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-5/9'
  },
  {
    name: 'color/chart/series-6',
    description: 'Sixth data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-6/9'
  },
  {
    name: 'color/chart/series-7',
    description: 'Seventh data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-7/9'
  },
  {
    name: 'color/chart/series-8',
    description: 'Eighth data-visualisation series.',
    scopes: ['FRAME_FILL', 'SHAPE_FILL', 'STROKE_COLOR'],
    target: 'color/chart-8/9'
  }
];

/** One target per role — the theme lives in Primitives, so there is nothing to vary here. */
type SemanticAliasMap = Record<string, string>;

/**
 * Three axes, one per layer: theme on Primitives, density here, brand on Brand. Keeping them
 * apart is what avoids a cartesian mode explosion — a single collection can only carry one.
 */
export const SEMANTIC_MODES = [
  { id: 'default', name: 'Default' },
  { id: 'compact', name: 'Compact' },
  { id: 'comfortable', name: 'Comfortable' }
] as const;

export const SEMANTIC_BASE_MODE = SEMANTIC_MODES[0];

function toCssVariable(name: string): string {
  return `var(--${name.replace(/\//g, '-')})`;
}

function toVariableId(name: string): string {
  return `semantic-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
}

export function deriveAliasMap(library: TokenLibrary): SemanticAliasMap {
  return Object.fromEntries(
    SEMANTIC_COLOR_DEFINITIONS.map((definition) => [
      definition.name,
      asAlias(findVariableValue(library, 'SEMANTIC', definition.name, 0))?.variableName ?? definition.target
    ])
  );
}

export function createInitialAliasMap(): SemanticAliasMap {
  return Object.fromEntries(
    SEMANTIC_COLOR_DEFINITIONS.map((definition) => [
      definition.name,
      definition.target
    ])
  ) as SemanticAliasMap;
}

function createAliasValue(collectionName: string, variableName: string): VariableModeValue {
  return {
    type: 'VARIABLE_ALIAS',
    collectionName,
    variableName
  };
}

/**
 * The typeface as a designer-facing role. It is not in SPACING_DEFINITIONS because those carry
 * literal overrides per density, and a font family has no density: the same alias is written to
 * every mode. It exists at all so text styles have something in the consumable tier to bind to —
 * styles never bind to a primitive.
 */
export const SEMANTIC_TYPEFACE_DEFINITIONS = [
  {
    name: 'font-family/default',
    description: 'The global typeface. Every text style binds its font family here.',
    scopes: ['FONT_FAMILY'] as FigmaVariableScope[],
    source: 'Scale',
    target: 'font-family/sans'
  }
];

/**
 * The icon role, which exists only while a set is chosen.
 *
 * It cannot live in the static list above: with no set chosen there is no Scale primitive to point
 * at, and a role aliasing a variable that was never created is a dangling alias the Spec Gate is
 * right to reject.
 */
export function createIconRoleVariables(selection: IconLibrarySelection): DesignVariable[] {
  const first = selection[0];
  if (!first) return [];

  const set = findIconSet(first.set);
  return [
    {
      id: toVariableId(ICON_FAMILY_ROLE),
      name: ICON_FAMILY_ROLE,
      resolvedType: 'STRING',
      description: `The default icon set, as the font family its glyphs live in. Currently ${set.name}.`,
      scopes: ['FONT_FAMILY'],
      codeSyntax: [{ platform: 'WEB', value: toCssVariable(ICON_FAMILY_ROLE) }],
      valuesByMode: Object.fromEntries(
        SEMANTIC_MODES.map((mode) => [mode.id, createAliasValue('Scale', iconFamilyVariable(set.id))])
      )
    }
  ];
}

export function createTypefaceVariables(): DesignVariable[] {
  return SEMANTIC_TYPEFACE_DEFINITIONS.map((definition) => ({
    id: toVariableId(definition.name),
    name: definition.name,
    resolvedType: 'STRING',
    description: definition.description,
    scopes: definition.scopes,
    codeSyntax: [{ platform: 'WEB', value: toCssVariable(definition.name) }],
    valuesByMode: Object.fromEntries(
      SEMANTIC_MODES.map((mode) => [mode.id, createAliasValue(definition.source, definition.target)])
    )
  }));
}

export function createSemanticVariables(aliasMap: SemanticAliasMap): DesignVariable[] {
  return SEMANTIC_COLOR_DEFINITIONS.map((definition) => {
    const source = definition.source ?? DEFAULT_SEMANTIC_SOURCE;
    return {
      id: toVariableId(definition.name),
      name: definition.name,
      resolvedType: 'COLOR',
      description: definition.description,
      scopes: definition.scopes,
      codeSyntax: [{ platform: 'WEB', value: toCssVariable(definition.name) }],
      // A colour role does not vary with density, so the same alias is written to every mode.
      valuesByMode: Object.fromEntries(
        SEMANTIC_MODES.map((mode) => [mode.id, createAliasValue(source, aliasMap[definition.name] ?? definition.target)])
      )
    };
  });
}

/** The collection a given semantic token draws from, for the panel's option list. */
export function semanticSourceOf(name: string): string {
  return SEMANTIC_COLOR_DEFINITIONS.find((definition) => definition.name === name)?.source ?? DEFAULT_SEMANTIC_SOURCE;
}

/**
 * Replaces only the roles it is given and keeps the rest. The colour roles and the numeric
 * roles are edited in separate panels but live in one collection, so a wholesale replace
 * would make each panel's sync silently delete the other's work.
 */
export function upsertSemanticVariables(library: TokenLibrary, incoming: DesignVariable[]): DesignVariable[] {
  const existing = library.variables.collections.find((collection) => collection.role === 'SEMANTIC')?.variables ?? [];
  const incomingByName = new Map(incoming.map((variable) => [variable.name, variable]));
  const existingNames = new Set(existing.map((variable) => variable.name));

  // Existing order is preserved; anything new lands at the end.
  const merged = existing.map((variable) => incomingByName.get(variable.name) ?? variable);
  const added = incoming.filter((variable) => !existingNames.has(variable.name));
  return [...merged, ...added];
}

/**
 * Puts the Semantic layer in step with the icon selection — including when the selection is empty.
 *
 * Upserting alone would be wrong here: deselecting every set has to *remove* the role, or the
 * library keeps an alias pointing at a Scale primitive the same sync just deleted.
 */
export function applyIconRole(library: TokenLibrary, selection: IconLibrarySelection): TokenLibrary {
  const existing = library.variables.collections.find((collection) => collection.role === 'SEMANTIC')?.variables ?? [];
  const without = existing.filter((variable) => variable.name !== ICON_FAMILY_ROLE);
  return updateSemanticCollection(library, [...without, ...createIconRoleVariables(selection)]);
}

export function updateSemanticCollection(library: TokenLibrary, variables: DesignVariable[]): TokenLibrary {
  const semanticCollection: VariableCollection = {
    id: 'collection-semantic',
    name: 'Semantic',
    role: 'SEMANTIC',
    sortOrder: 3,
    hiddenFromPublishing: false,
    allowedConsumer: 'DESIGNERS',
    description: 'Designer-facing roles, colour and numeric. Colour follows the theme mode on Primitives; the density modes here scale the numeric roles.',
    modes: SEMANTIC_MODES.map((mode) => ({ id: mode.id, name: mode.name })),
    variables
  };

  const hasSemantic = library.variables.collections.some((collection) => collection.role === 'SEMANTIC');

  return {
    ...library,
    meta: {
      ...library.meta,
      updatedAt: new Date().toISOString()
    },
    variables: {
      ...library.variables,
      collections: hasSemantic
        ? library.variables.collections.map((collection) =>
            collection.role === 'SEMANTIC' ? { ...collection, ...semanticCollection } : collection
          )
        : [...library.variables.collections, semanticCollection].sort((a, b) => a.sortOrder - b.sortOrder)
    }
  };
}

function getColorNamesFrom(library: TokenLibrary, collectionName: string): string[] {
  return (
    library.variables.collections
      .find((collection) => collection.name === collectionName)
      ?.variables.filter((variable) => variable.resolvedType === 'COLOR')
      .map((variable) => variable.name)
      .sort() ?? []
  );
}

function getPrimitiveColorNames(library: TokenLibrary): string[] {
  return (
    library.variables.collections
      .find((collection) => collection.role === 'THEME')
      ?.variables.filter((variable) => variable.resolvedType === 'COLOR')
      .map((variable) => variable.name)
      .sort() ?? []
  );
}

export function SemanticSetupPanel({
  library,
  onLibraryChange,
  copy,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [aliasMap, setAliasMap] = useState<SemanticAliasMap>(() => deriveAliasMap(library));
  const [synced, setSynced] = useState(false);
  const dirty = useMemo(
    () => JSON.stringify(aliasMap) !== JSON.stringify(deriveAliasMap(library)),
    [aliasMap, library]
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  /**
   * `<details>` keeps its children mounted whether it is open or not, so this reference table
   * was in the DOM from first paint even though it starts collapsed. It is built on demand now.
   */
  const [tableOpen, setTableOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [modifiedOnly, setModifiedOnly] = useState(false);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const primitiveColorNames = useMemo(() => getPrimitiveColorNames(library), [library]);
  const brandColorNames = useMemo(() => getColorNamesFrom(library, 'Brand'), [library]);
  const optionsFor = (definition: { name: string }) =>
    semanticSourceOf(definition.name) === 'Brand' ? brandColorNames : primitiveColorNames;
  const semanticVariables = useMemo(() => createSemanticVariables(aliasMap), [aliasMap]);
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          SEMANTIC_COLOR_DEFINITIONS.map((definition) => definition.name.split('/')[1]).filter(Boolean)
        )
      ).sort(),
    []
  );
  const visibleDefinitions = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();

    return SEMANTIC_COLOR_DEFINITIONS.filter((definition) => {
      const current = aliasMap[definition.name] ?? definition.target;
      const options = semanticSourceOf(definition.name) === 'Brand' ? brandColorNames : primitiveColorNames;
      const tokenCategory = definition.name.split('/')[1] ?? '';
      const modified = current !== definition.target;
      const issue = !options.includes(current);
      const matchesQuery =
        !normalizedQuery ||
        definition.name.toLowerCase().includes(normalizedQuery) ||
        current.toLowerCase().includes(normalizedQuery) ||
        definition.scopes.some((scope) => scope.toLowerCase().includes(normalizedQuery));

      return (
        matchesQuery &&
        (!category || tokenCategory === category) &&
        (!modifiedOnly || modified) &&
        (!issuesOnly || issue)
      );
    });
  }, [aliasMap, brandColorNames, category, deferredQuery, issuesOnly, modifiedOnly, primitiveColorNames]);

  function updateAlias(variableName: string, primitiveName: string): void {
    setAliasMap((current) => ({ ...current, [variableName]: primitiveName }));
  }

  function syncSemantic(): void {
    onLibraryChange(updateSemanticCollection(library, upsertSemanticVariables(library, semanticVariables)));
    setSynced(true);
    window.setTimeout(() => setSynced(false), 1600);
  }

  return (
    <div className="semantic-setup">
      <div className="primitive-setup__intro">
        <div>
          <p className="eyebrow">{copy.variables.semantic.eyebrow}</p>
          <h3>{copy.variables.semantic.title}</h3>
          <p>{copy.variables.semantic.description}</p>
        </div>
        <Button type="button" onClick={syncSemantic}>
          {synced ? copy.variables.semantic.synced : copy.variables.semantic.syncToSemantic}
        </Button>
      </div>

      <Disclosure
        title={copy.disclosure.roleTable}
        meta={`${SEMANTIC_COLOR_DEFINITIONS.length} ${copy.disclosure.roles}`}
        onToggle={setTableOpen}
      >
        {tableOpen ? (
          <div className="token-browser">
            <TokenFilterBar
              query={query}
              onQueryChange={setQuery}
              categories={categories}
              category={category}
              onCategoryChange={setCategory}
              modifiedOnly={modifiedOnly}
              onModifiedOnlyChange={setModifiedOnly}
              issuesOnly={issuesOnly}
              onIssuesOnlyChange={setIssuesOnly}
              visibleCount={visibleDefinitions.length}
              totalCount={SEMANTIC_COLOR_DEFINITIONS.length}
              copy={copy.tokenFilters}
            />
            {visibleDefinitions.length > 0 ? (
              <div className="semantic-table">
                <div className="semantic-table__row semantic-table__row--head semantic-table__row--single">
                  <span>{copy.variables.semantic.token}</span>
                  <span>{copy.variables.semantic.target}</span>
                  <span>{copy.variables.semantic.scopes}</span>
                </div>
                {visibleDefinitions.map((definition) => {
                  const current = aliasMap[definition.name] ?? definition.target;
                  const options = optionsFor(definition);
                  const modified = current !== definition.target;
                  const issue = !options.includes(current);
                  return (
                    <div
                      key={definition.name}
                      className={`semantic-table__row semantic-table__row--single${issue ? ' semantic-table__row--issue' : ''}`}
                    >
                      <strong>
                        {definition.name}
                        {modified ? <span className="token-state token-state--modified">{copy.tokenFilters.modified}</span> : null}
                        {issue ? <span className="token-state token-state--issue">{copy.tokenFilters.issue}</span> : null}
                      </strong>
                      <TokenSelect
                        value={current}
                        options={options}
                        onChange={(target) => updateAlias(definition.name, target)}
                        ariaLabel={definition.name}
                      />
                      <span className="scope-list">{definition.scopes.join(', ')}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="token-filter-empty">
                <strong>{copy.tokenFilters.emptyTitle}</strong>
                <span>{copy.tokenFilters.emptyDescription}</span>
              </div>
            )}
          </div>
        ) : null}
      </Disclosure>
    </div>
  );
}
