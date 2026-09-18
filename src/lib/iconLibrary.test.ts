import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import {
  createInitialIconLibrary,
  deriveIconLibrary,
  findIconSet,
  findIconWeight,
  ICON_FAMILY_ROLE,
  ICON_SETS,
  iconCount,
  iconFamilyVariable,
  loadIconArtwork,
  resolveIconFamily,
  type IconLibrarySelection
} from '../features/variables/IconLibraryEditor';
import { asAlias, findCollection, findVariableValue } from './derive';
import { buildIconsExport as build, createIconsExportFile, ICONS_EXPORT_FILENAME, ICONS_PAGE } from './figmaIcons';
import { buildSyncedLibrary } from './syncedLibrary';
import { validateVariableSpec } from './variableSpecRules';

/** The browser's artwork loader. The server passes its own; the export shape is the same either way. */
const buildIconsExport_ = (library: Parameters<typeof build>[0]) => build(library, loadIconArtwork);

const NONE: IconLibrarySelection = [];
const ONE: IconLibrarySelection = [{ set: 'lucide', weight: 'regular' }];
const BOTH: IconLibrarySelection = [
  { set: 'phosphor', weight: 'bold' },
  { set: 'lucide', weight: 'regular' }
];
const SELECTIONS: Array<[label: string, selection: IconLibrarySelection]> = [
  ['none', NONE],
  ['one', ONE],
  ['both', BOTH]
];

const withIcons = (selection: IconLibrarySelection) =>
  buildSyncedLibrary(sampleLibrary, undefined, undefined, selection);

const scaleIconNames = (selection: IconLibrarySelection) =>
  findCollection(withIcons(selection), 'SCALE')!
    .variables.filter((variable) => variable.name.startsWith('icon-family/'))
    .map((variable) => variable.name);

describe('choosing none, one or several icon sets', () => {
  it('creates one Scale primitive per chosen set, and none otherwise', () => {
    expect(scaleIconNames(NONE)).toEqual([]);
    expect(scaleIconNames(ONE)).toEqual(['icon-family/lucide']);
    expect(scaleIconNames(BOTH)).toEqual(['icon-family/phosphor', 'icon-family/lucide']);
  });

  it('points the role at the first chosen set, and drops the role when none is chosen', () => {
    // Nothing may assume an icon token exists: a library with no icon set is the state every
    // file starts in, and a role aliasing a primitive that was never created is a dangling alias.
    expect(findVariableValue(withIcons(NONE), 'SEMANTIC', ICON_FAMILY_ROLE)).toBeUndefined();
    expect(asAlias(findVariableValue(withIcons(ONE), 'SEMANTIC', ICON_FAMILY_ROLE))?.variableName).toBe(
      'icon-family/lucide'
    );
    expect(asAlias(findVariableValue(withIcons(BOTH), 'SEMANTIC', ICON_FAMILY_ROLE))?.variableName).toBe(
      'icon-family/phosphor'
    );
  });

  it.each(SELECTIONS)('raises no spec-gate error with %s selected', (_label, selection) => {
    const errors = validateVariableSpec(withIcons(selection), 'en')
      .filter((check) => check.severity === 'error')
      .map((check) => check.detail);
    expect(errors).toEqual([]);
  });

  it.each(SELECTIONS)('round-trips the %s selection, in order', (_label, selection) => {
    expect(deriveIconLibrary(withIcons(selection))).toEqual(selection);
  });

  it('carries the weight on the token, so two sets can run at different weights', () => {
    const scale = findCollection(withIcons(BOTH), 'SCALE')!;
    const phosphor = scale.variables.find((variable) => variable.name === 'icon-family/phosphor')!;
    const lucide = scale.variables.find((variable) => variable.name === 'icon-family/lucide')!;
    expect(phosphor.valuesByMode.value).toBe('Phosphor-Bold');
    expect(lucide.valuesByMode.value).toBe('lucide');
  });

  it('scopes every icon token to the font family picker and nothing else', () => {
    for (const variable of findCollection(withIcons(BOTH), 'SCALE')!.variables) {
      if (!variable.name.startsWith('icon-family/')) continue;
      expect(variable.scopes, variable.name).toEqual(['FONT_FAMILY']);
      expect(variable.codeSyntax?.[0].value, variable.name).toBe(`var(--${variable.name.replace('/', '-')})`);
    }
  });

  it('falls back to the default rather than to nothing', () => {
    expect(deriveIconLibrary(sampleLibrary)).toEqual([]);
    expect(createInitialIconLibrary()).toEqual([{ set: 'phosphor', weight: 'regular' }]);
    expect(resolveIconFamily({ set: 'nonesuch', weight: 'nonesuch' })).toBe('Phosphor');
    expect(findIconWeight(findIconSet('lucide'), 'duotone').id).toBe('regular');
  });
});

describe('the icon artwork', () => {
  const EVERY_ARTWORK = ICON_SETS.flatMap((set) => set.weights.map((weight) => [set, weight] as const));

  it.each(EVERY_ARTWORK)('ships $0.name at every weight it offers, here %s', async (set, weight) => {
    // A weight the panel offers but the artwork lacks would draw the wrong icon, silently.
    const artwork = await loadIconArtwork(set.id, weight.id);
    expect(artwork.set).toBe(set.id);
    expect(artwork.weight).toBe(weight.id);
    expect(Object.keys(artwork.icons)).toHaveLength(set.iconCount);
  });

  it.each(ICON_SETS)('matches the $name count the panel states without loading the artwork', (set) => {
    expect(iconCount(set.id)).toBe(set.iconCount);
  });

  it.each(ICON_SETS)('gives $name drawable markup for every icon', async (set) => {
    const artwork = await loadIconArtwork(set.id, set.defaultWeight);
    for (const [name, markup] of Object.entries(artwork.icons)) {
      expect(name, `${set.id}/${name}`).toMatch(/^[a-z0-9-]+$/);
      // Bare path data would have dropped every Lucide icon drawn with a circle, line or rect.
      expect(markup, `${set.id}/${name}`).toMatch(/^<(path|circle|rect|line|polyline|polygon|ellipse)\b/);
    }
  });

  it.each(ICON_SETS)('has every $name preview icon in the artwork', async (set) => {
    const artwork = await loadIconArtwork(set.id, set.defaultWeight);
    for (const icon of set.sample) expect(artwork.icons[icon], `${set.id}/${icon}`).toBeTruthy();
  });

  it('keeps the two packages apart: the font names the token, the core draws the icon', async () => {
    const phosphor = await loadIconArtwork('phosphor', 'regular');
    expect(phosphor.package).toBe('@phosphor-icons/core');
    expect(findIconSet('phosphor').package).toBe('@phosphor-icons/web');
  });

  it('refuses a weight it has no artwork for rather than drawing the wrong one', async () => {
    await expect(loadIconArtwork('phosphor', 'nonesuch')).rejects.toThrow(/build-icon-catalog/);
  });
});

describe('the icons export', () => {
  it('names the page the plugin builds', async () => {
    expect(ICONS_PAGE).toBe('Icons Library');
    expect((await buildIconsExport_(withIcons(ONE))).page).toBe(ICONS_PAGE);
  });

  it.each(SELECTIONS)('carries every set with %s selected, so the choice stays open', async (_label, selection) => {
    // Whether a page of components gets built is an import-time decision, and exporting only the
    // adopted sets would take it away before anyone saw the dialog.
    const exported = await buildIconsExport_(withIcons(selection));
    expect(exported.sets.map((set) => set.id)).toEqual(['phosphor', 'lucide']);
    for (const set of exported.sets) {
      expect(set.icons).toHaveLength(iconCount(set.id));
      expect(set.selected).toBe(selection.some((choice) => choice.set === set.id));
      expect(set.familyVariable).toBe(set.selected ? iconFamilyVariable(set.id) : null);
    }
  });

  it('travels as its own file, so the icons can be imported alone', async () => {
    const file = await createIconsExportFile(withIcons(NONE), loadIconArtwork);
    expect(file.filename).toBe(ICONS_EXPORT_FILENAME);
    expect((file.data as { format: string }).format).toBe('hertls.figma-icons/1');
  });

  it('draws an adopted set at its chosen weight and an unadopted one at its default', async () => {
    const exported = await buildIconsExport_(withIcons(BOTH));
    expect(exported.sets[0].family).toBe(resolveIconFamily({ set: 'phosphor', weight: 'bold' }));

    const neither = await buildIconsExport_(withIcons(NONE));
    expect(neither.sets[0].family).toBe('Phosphor');
    expect(neither.sets.every((set) => set.selected === false)).toBe(true);
  });

  it('sorts the icons and reports both packages', async () => {
    for (const set of (await buildIconsExport_(withIcons(BOTH))).sets) {
      expect(set.icons).toEqual([...set.icons].sort((a, b) => a.name.localeCompare(b.name)));
      expect(set.package).toMatch(/\S/);
      expect(set.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(set.artworkPackage).toMatch(/\S/);
      expect(set.artworkVersion).toMatch(/^\d+\.\d+\.\d+$/);
      expect(set.license).toMatch(/\S/);
    }
  });

  it('gives a stroked set the attributes without which Figma draws nothing', async () => {
    const exported = await buildIconsExport_(withIcons(BOTH));
    const lucide = exported.sets.find((set) => set.id === 'lucide')!;
    const phosphor = exported.sets.find((set) => set.id === 'phosphor')!;

    expect(lucide.svgAttributes).toContain('fill="none"');
    expect(lucide.svgAttributes).toContain('stroke-width="2"');
    expect(lucide.svgAttributes).toContain('viewBox="0 0 24 24"');
    expect(phosphor.svgAttributes).toContain('fill="#000000"');
    expect(phosphor.svgAttributes).toContain('viewBox="0 0 256 256"');
  });
});
