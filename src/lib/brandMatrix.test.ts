import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { buildSyncedLibrary } from './syncedLibrary';
import { validateVariableSpec } from './variableSpecRules';
import { createFigmaExportFiles } from './figmaDtcg';
import { createCombinedPluginPayload, createPortableDesignTokenExport } from './payloads';
import { createStylesExportFile } from './figmaStyles';
import { applyGeneratedSeeds, CHART_SERIES, createInitialSystemColors } from '../features/variables/ColorRampGenerator';
import { contrastRatio } from './colorRamp';
import { isRgbaColor } from './color';
import type { RgbaColor, TokenLibrary, VariableModeValue } from '../domain/types';

/**
 * The ten brand colours the plan names for manual QA, run as a matrix instead.
 *
 * "The page looks fine" is not an acceptance condition for a colour system: the failures that
 * matter — a status pair that measures 2:1, an alias pointing at a ramp nobody generated, an
 * export whose colour values stopped being hex — are all invisible on a screen that renders
 * without throwing.
 */
const BRANDS: Array<[name: string, hex: string]> = [
  ['Purple', '#381E72'],
  ['Blue', '#0066FF'],
  ['Green', '#00875A'],
  ['Red', '#D92D20'],
  ['Yellow', '#FFE600'],
  ['Black', '#000000'],
  ['White', '#FFFFFF'],
  ['Gray', '#808080'],
  ['Neon Lime', '#B4FF00'],
  ['Magenta', '#FF2D92']
];

function libraryFor(hex: string): TokenLibrary {
  const colors = applyGeneratedSeeds(createInitialSystemColors(), hex, 'balanced');
  expect(colors, `${hex} produced no seeds`).not.toBeNull();
  return buildSyncedLibrary(sampleLibrary, colors!);
}

function resolve(library: TokenLibrary, collectionName: string, variableName: string, themeMode: string): RgbaColor | undefined {
  const collection = library.variables.collections.find((candidate) => candidate.name === collectionName);
  const variable = collection?.variables.find((candidate) => candidate.name === variableName);
  if (!collection || !variable) return undefined;

  const mode = collection.modes.find((candidate) => candidate.name === themeMode) ?? collection.modes[0];
  const value: VariableModeValue | undefined = variable.valuesByMode[mode.id];
  if (typeof value === 'object' && value !== null && 'type' in value && value.type === 'VARIABLE_ALIAS') {
    return resolve(library, value.collectionName, value.variableName, themeMode);
  }
  return isRgbaColor(value) ? value : undefined;
}

const THEMES = ['Light', 'Dark'] as const;

/** The pairs a designer would click through by hand: button, alerts, link, focus. */
const SURFACE_PAIRS: Array<[label: string, bg: string, fg: string]> = [
  ['primary button', 'color/action/primary/bg', 'color/action/primary/fg'],
  ['danger button', 'color/action/danger/bg', 'color/action/danger/fg'],
  ['success alert', 'color/status/success/bg', 'color/status/success/fg'],
  ['warning alert', 'color/status/warning/bg', 'color/status/warning/fg'],
  ['danger alert', 'color/status/danger/bg', 'color/status/danger/fg'],
  ['info alert', 'color/status/info/bg', 'color/status/info/fg'],
  ['link on page', 'color/surface/default', 'color/content/link']
];

describe.each(BRANDS)('%s (%s) generates a system that holds up', (_name, hex) => {
  const library = libraryFor(hex);

  it('raises no Spec Gate error', () => {
    const errors = validateVariableSpec(library, 'en')
      .filter((check) => check.severity === 'error')
      .map((check) => check.detail);
    expect(errors).toEqual([]);
  });

  it('carries every interface pair at readable contrast in both themes', () => {
    const offenders: string[] = [];
    for (const theme of THEMES) {
      for (const [label, bg, fg] of SURFACE_PAIRS) {
        const background = resolve(library, 'Semantic', bg, theme);
        const foreground = resolve(library, 'Semantic', fg, theme);
        if (!background || !foreground) {
          offenders.push(`${theme} ${label}: unresolved`);
          continue;
        }
        const ratio = contrastRatio(background, foreground);
        if (ratio < 4.5) offenders.push(`${theme} ${label}: ${ratio.toFixed(2)}:1`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('gives the focus ring something visible to sit on', () => {
    for (const theme of THEMES) {
      const focus = resolve(library, 'Semantic', 'color/border/focus', theme);
      const page = resolve(library, 'Semantic', 'color/surface/default', theme);
      expect(focus, theme).toBeDefined();
      expect(page, theme).toBeDefined();
      // The 3:1 a non-text indicator needs to be perceivable against its background.
      expect(contrastRatio(focus!, page!), `${theme} focus ring`).toBeGreaterThanOrEqual(3);
    }
  });

  it('resolves all eight chart series to a real colour in both themes', () => {
    for (const theme of THEMES) {
      const series = CHART_SERIES.map((index) => resolve(library, 'Semantic', `color/chart/series-${index}`, theme));
      expect(series.filter(Boolean).length, theme).toBe(CHART_SERIES.length);
      // Two series rendering the same colour is two series a reader cannot tell apart.
      const rendered = series.map((color) => `${color!.r},${color!.g},${color!.b}`);
      expect(new Set(rendered).size, `${theme} duplicate series`).toBe(CHART_SERIES.length);
    }
  });

  it('exports a DTCG bundle whose every colour is a hex and every alias resolves', () => {
    const files = createFigmaExportFiles(library);
    expect(files[0].filename).toBe('manifest.json');
    expect(files.length).toBeGreaterThan(1);

    const names = new Set<string>();
    const leaves: Array<{ $type?: string; $value?: unknown }> = [];
    const walk = (node: unknown, path: string[]): void => {
      if (typeof node !== 'object' || node === null) return;
      if ('$value' in node) {
        leaves.push(node as { $type?: string; $value?: unknown });
        names.add(path.join('.'));
        return;
      }
      for (const [key, child] of Object.entries(node)) walk(child, [...path, key]);
    };
    for (const file of files.slice(1)) walk(file.data, []);

    const badColors = leaves
      .filter((leaf) => leaf.$type === 'color' && typeof leaf.$value === 'string' && !(leaf.$value as string).startsWith('{'))
      .filter((leaf) => !/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(leaf.$value as string))
      .map((leaf) => String(leaf.$value));
    expect(badColors).toEqual([]);

    const dangling = leaves
      .filter((leaf) => typeof leaf.$value === 'string' && (leaf.$value as string).startsWith('{'))
      .map((leaf) => (leaf.$value as string).slice(1, -1))
      .filter((reference) => !names.has(reference));
    expect(dangling).toEqual([]);
  });

  it('keeps the plugin payload and the portable export intact', () => {
    const payload = createCombinedPluginPayload(library);
    expect(payload.action).toBe('CREATE_ALL');
    expect(payload.variables?.collections.length).toBe(library.variables.collections.length);
    expect(payload.styles?.paint.length).toBe(library.styles.paint.length);
    expect(payload.bindings?.length).toBe(library.bindings.length);

    const styles = createStylesExportFile(library);
    expect((styles.data as { format: string }).format).toBe('hertls.figma-styles/1');

    const portable = createPortableDesignTokenExport(library);
    expect(Object.keys(portable.variables as object)).toContain('Theme');
    expect(portable.styles).toBeDefined();
    expect(portable.bindings).toBeDefined();

    // Whatever else changed, the payloads must still survive a JSON round trip: they are
    // written to a file and read back by the plugin, not passed in memory.
    expect(() => JSON.parse(JSON.stringify({ payload, styles, portable }))).not.toThrow();
  });
});

describe('the gate now measures what it used to skip', () => {
  // The focus ring was aliased to step 9 — the seed verbatim, which does not move with the
  // theme. A white brand put a 1.02:1 ring on the light page, a black one a 1.11:1 ring on the
  // dark page, and the shipped default measured 2.06:1. None of it was reported, because the
  // gate only ever measured roles that came in /bg + /fg pairs.
  it('reports a focus ring that cannot be seen against the page', () => {
    const library = libraryFor('#FFFFFF');
    const broken = structuredClone(library);
    const brand = broken.variables.collections.find((candidate) => candidate.role === 'BRAND')!;
    const focus = brand.variables.find((candidate) => candidate.name === 'brand/border/focus')!;
    for (const mode of brand.modes) {
      focus.valuesByMode[mode.id] = {
        type: 'VARIABLE_ALIAS',
        collectionName: 'Theme',
        // Step 9 is the old target: the seed itself, here a pure white on a near-white page.
        variableName: 'color/primary/9'
      };
    }

    const errors = validateVariableSpec(broken, 'en').filter((check) => check.severity === 'error');
    expect(errors.some((check) => check.detail.includes('color/border/focus'))).toBe(true);
  });

  it('holds the focus ring to 3:1, not to the 4.5:1 meant for text', () => {
    // A ring marks something rather than says something. Holding it to the text floor would
    // reject rings that are perfectly visible, and the gate would get ignored.
    const errors = validateVariableSpec(libraryFor('#0066FF'), 'en').filter((check) => check.severity === 'error');
    expect(errors).toEqual([]);
  });
});
