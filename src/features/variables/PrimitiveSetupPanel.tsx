import { useEffect, useMemo, useState } from 'react';
import type { DesignVariable, FigmaVariableScope, TokenLibrary, VariableCollection } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { Button } from '@/components/ui/button';
import { BASE_RAMP_STEP, generateAlphaRamp, generateColorRamp, pickOnColor } from '../../lib/colorRamp';
import { deriveSystemColors, type SystemColorInput } from './ColorRampGenerator';
import { derivePrimitiveGroups, PrimitiveValueEditor, type PrimitiveNumberGroup } from './PrimitiveValueEditor';
import { createFontFamilyVariable, deriveFontFamily, FontFamilyEditor } from './FontFamilyEditor';
import {
  createIconFamilyVariables,
  deriveIconLibrary,
  IconLibraryEditor,
  type IconLibrarySelection
} from './IconLibraryEditor';
import { applyIconRole } from './SemanticSetupPanel';
import { applyGlobalFont } from '../../lib/globalFont';

function toCssVariable(name: string): string {
  return `var(--${name.replace(/\//g, '-')})`;
}

function toVariableId(name: string): string {
  return `primitive-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
}

/**
 * Figma defaults unscoped variables to ALL_SCOPES, which pollutes every property picker.
 * Primitives are alias-only, but they still get the scopes their group can legitimately fill.
 */
const NUMBER_SCOPES_BY_PREFIX: Array<[string, FigmaVariableScope[]]> = [
  ['space/', ['GAP']],
  ['size/', ['WIDTH_HEIGHT']],
  ['radius/', ['CORNER_RADIUS']],
  ['border-width/', ['STROKE_FLOAT']],
  ['font-size/', ['FONT_SIZE']],
  ['line-height/', ['LINE_HEIGHT']],
  ['opacity/', ['OPACITY']],
  ['blur/', ['EFFECT_FLOAT']],
  ['elevation/', ['EFFECT_FLOAT']]
];

const COLOR_PRIMITIVE_SCOPES: FigmaVariableScope[] = ['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'];

function scopesForNumberPrimitive(name: string): FigmaVariableScope[] {
  return NUMBER_SCOPES_BY_PREFIX.find(([prefix]) => name.startsWith(prefix))?.[1] ?? ['ALL_SCOPES'];
}

export function createColorVariables(colors: SystemColorInput[]): DesignVariable[] {
  return colors.flatMap((color) => {
    const light = generateColorRamp(color.name, color.base, 'light');
    const dark = generateColorRamp(color.name, color.base, 'dark');
    if (!light || !dark) return [];

    const opaque: DesignVariable[] = light.map((step, index) => ({
      id: toVariableId(step.name),
      name: step.name,
      resolvedType: 'COLOR',
      description: `${color.id} primitive color ramp step ${step.step}: ${step.responsibility}.`,
      scopes: COLOR_PRIMITIVE_SCOPES,
      codeSyntax: [{ platform: 'WEB', value: step.cssVariable }],
      valuesByMode: {
        light: step.rgba,
        dark: dark[index].rgba
      }
    }));

    // The solid fill is the same colour in both themes, so its on-colour is too — measured
    // once against the light scale, whose step 12 is a genuine near-black ink.
    const on = pickOnColor(color.name, light);
    const onColor: DesignVariable = {
      id: toVariableId(on.name),
      name: on.name,
      resolvedType: 'COLOR',
      description: `Foreground measured to sit on ${color.name}/${BASE_RAMP_STEP}: ${on.against} at ${on.ratio}:1.`,
      scopes: ['TEXT_FILL'],
      codeSyntax: [{ platform: 'WEB', value: on.cssVariable }],
      valuesByMode: {
        light: on.rgba,
        dark: on.rgba
      }
    };

    // Only the neutral ramp gets an alpha companion: shadows and scrims should read as the
    // system's own near-black at reduced opacity, never as a tinted hue.
    if (color.id !== 'neutral') return [...opaque, onColor];

    const ink = light[light.length - 1].rgba;
    const alphaLight = generateAlphaRamp(`${color.name}-alpha`, ink, 'light');
    const alphaDark = generateAlphaRamp(`${color.name}-alpha`, ink, 'dark');
    const alpha: DesignVariable[] = alphaLight.map((step, index) => ({
      id: toVariableId(step.name),
      name: step.name,
      resolvedType: 'COLOR',
      description: `neutral alpha primitive step ${step.step}: ${step.responsibility}.`,
      scopes: COLOR_PRIMITIVE_SCOPES,
      codeSyntax: [{ platform: 'WEB', value: step.cssVariable }],
      valuesByMode: {
        light: step.rgba,
        dark: alphaDark[index].rgba
      }
    }));

    return [...opaque, onColor, ...alpha];
  });
}

export function createNumberVariables(groups: PrimitiveNumberGroup[]): DesignVariable[] {
  return groups.flatMap((group) =>
    group.tokens.map((token) => ({
      id: toVariableId(token.name),
      name: token.name,
      resolvedType: 'FLOAT',
      description: token.bindTo
        ? `${group.id} primitive value paired with ${token.bindTo}.`
        : `${group.id} primitive value.`,
      scopes: scopesForNumberPrimitive(token.name),
      codeSyntax: [{ platform: 'WEB', value: toCssVariable(token.name) }],
      valuesByMode: {
        value: token.value
      }
    }))
  );
}

function upsertCollection(library: TokenLibrary, collection: VariableCollection): TokenLibrary {
  const exists = library.variables.collections.some((candidate) => candidate.role === collection.role);
  return {
    ...library,
    meta: { ...library.meta, updatedAt: new Date().toISOString() },
    variables: {
      ...library.variables,
      collections: exists
        ? library.variables.collections.map((candidate) => (candidate.role === collection.role ? { ...candidate, ...collection } : candidate))
        : [...library.variables.collections, collection].sort((a, b) => a.sortOrder - b.sortOrder)
    }
  };
}

/**
 * The colour scales, and the only collection with a theme axis. Its name is what Figma shows
 * on the mode switch, so it is named for what a designer is doing — choosing a theme — rather
 * than for where it sits in the token architecture.
 */
export function updateThemeCollection(library: TokenLibrary, variables: DesignVariable[]): TokenLibrary {
  return upsertCollection(library, {
    id: 'collection-theme',
    name: 'Theme',
    role: 'THEME',
    sortOrder: 1,
    hiddenFromPublishing: false,
    allowedConsumer: 'ALIAS_ONLY',
    description: 'Colour scales, one value per theme. Consumed through aliases, never bound directly to a layer.',
    modes: [
      { id: 'light', name: 'Light' },
      { id: 'dark', name: 'Dark' }
    ],
    variables
  });
}

/** Spacing, size, radius, stroke, type and effect values. Nothing here varies by theme. */
export function updateScaleCollection(library: TokenLibrary, variables: DesignVariable[]): TokenLibrary {
  return upsertCollection(library, {
    id: 'collection-scale',
    name: 'Scale',
    role: 'SCALE',
    sortOrder: 2,
    hiddenFromPublishing: false,
    allowedConsumer: 'ALIAS_ONLY',
    description: 'Numeric scales. One mode, because none of these values depend on the theme.',
    variables,
    modes: [{ id: 'value', name: 'Value' }]
  });
}

export function PrimitiveSetupPanel({
  library,
  onLibraryChange,
  copy,
  colors,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  /**
   * Lifted to App.tsx and owned by the brand step's colour generator now — read here only, to
   * fold into the combined Theme + Scale write and to block that sync on an unparseable hex.
   */
  colors: SystemColorInput[];
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [groups, setGroups] = useState<PrimitiveNumberGroup[]>(() => derivePrimitiveGroups(library));
  const [fontFamily, setFontFamily] = useState<string>(() => deriveFontFamily(library));
  const [iconLibrary, setIconLibrary] = useState<IconLibrarySelection>(() => deriveIconLibrary(library));
  const [synced, setSynced] = useState(false);

  // A hex that fails to parse produces no ramp at all. Syncing anyway would delete twelve
  // primitives and leave every semantic alias that pointed at them dangling, silently.
  const invalidColors = useMemo(() => colors.filter((color) => !generateColorRamp(color.name, color.base)), [colors]);

  // Dirty means the draft no longer matches what re-deriving from the library would produce —
  // the same comparison the Sync button implicitly relies on to know it has something to write.
  const dirty = useMemo(
    () =>
      JSON.stringify({ colors, groups, fontFamily, iconLibrary }) !==
      JSON.stringify({
        colors: deriveSystemColors(library),
        groups: derivePrimitiveGroups(library),
        fontFamily: deriveFontFamily(library),
        iconLibrary: deriveIconLibrary(library)
      }),
    [colors, groups, fontFamily, iconLibrary, library]
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  function syncPrimitives(): void {
    if (invalidColors.length > 0) return;
    // Two collections, one button: the colour scales and the numeric scales are authored
    // together but must not share a mode axis.
    // The typeface is a Scale variable like the numeric scales, but it also has to reach the text
    // styles — a font token nothing reads is not a global font.
    onLibraryChange(
      applyIconRole(
        applyGlobalFont(
          updateScaleCollection(updateThemeCollection(library, createColorVariables(colors)), [
            ...createNumberVariables(groups),
            createFontFamilyVariable(fontFamily),
            ...createIconFamilyVariables(iconLibrary)
          ]),
          fontFamily
        ),
        iconLibrary
      )
    );
    setSynced(true);
    window.setTimeout(() => setSynced(false), 1600);
  }

  return (
    <div className="primitive-setup">
      <div className="primitive-setup__intro">
        <div>
          <p className="eyebrow">{copy.variables.primitives.eyebrow}</p>
          <h3>{copy.variables.primitives.title}</h3>
          <p>{copy.variables.primitives.description}</p>
        </div>
        <div className="primitive-setup__sync">
          {invalidColors.length > 0 ? (
            <p className="primitive-setup__blocked" role="alert">
              {copy.variables.primitives.syncBlocked.replace('{roles}', invalidColors.map((color) => color.name).join(', '))}
            </p>
          ) : null}
          <Button type="button" onClick={syncPrimitives} disabled={invalidColors.length > 0}>
            {synced ? copy.variables.primitives.synced : copy.variables.primitives.syncToPrimitives}
          </Button>
        </div>
      </div>

      <p className="primitive-setup__colour-note">
        {copy.variables.primitives.colourLivesInBrand.replace('{count}', String(colors.length))}
      </p>

      <Disclosure title={copy.disclosure.colourScales} meta={`${groups.length} scales`}>
        <div className="primitive-step">
          <span>1</span>
          <div>
            <h4>{copy.variables.primitives.valueStep}</h4>
            <PrimitiveValueEditor groups={groups} onGroupsChange={setGroups} copy={copy} />
          </div>
        </div>

        <div className="primitive-step">
          <span>2</span>
          <div>
            <h4>{copy.variables.primitives.fontStep}</h4>
            <FontFamilyEditor fontFamily={fontFamily} onFontFamilyChange={setFontFamily} copy={copy} />
          </div>
        </div>

        <div className="primitive-step">
          <span>3</span>
          <div>
            <h4>{copy.variables.primitives.iconStep}</h4>
            <IconLibraryEditor iconLibrary={iconLibrary} onIconLibraryChange={setIconLibrary} copy={copy} />
          </div>
        </div>
      </Disclosure>
    </div>
  );
}
