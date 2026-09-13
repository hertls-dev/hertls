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
  loadIconCatalogue,
  loadIconGlyphs,
  resolveIconFamily,
  type IconLibrarySelection
} from '../features/variables/IconLibraryEditor';
import { asAlias, findCollection, findVariableValue } from './derive';
import { buildIconsExport, createIconsExportFile, ICONS_EXPORT_FILENAME, ICONS_PAGE } from './figmaIcons';
import { buildSyncedLibrary } from './syncedLibrary';
import { validateVariableSpec } from './variableSpecRules';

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

describe('the icon catalogue', () => {
  it.each(ICON_SETS)('was built from the version $name is pinned to', async (set) => {
    // The token records a family, so a catalogue built from another version would name glyphs
    // the installed font draws differently.
    const catalogue = await loadIconCatalogue();
    expect(catalogue[set.id]?.version).toBe(set.version);
  });

  it.each(ICON_SETS)('has exactly the $name icon count the panel states', async (set) => {
    // The count is stated on the set so the panel need not pull in 100KB of glyph data to show it.
    const glyphs = await loadIconGlyphs(set.id);
    expect(Object.keys(glyphs)).toHaveLength(set.iconCount);
    expect(iconCount(set.id)).toBe(set.iconCount);
  });

  it.each(ICON_SETS)('gives $name a codepoint for every icon it lists', async (set) => {
    const glyphs = await loadIconGlyphs(set.id);
    for (const [name, codepoint] of Object.entries(glyphs)) {
      expect(name, `${set.id}/${name}`).toMatch(/^[a-z0-9-]+$/);
      expect(codepoint, `${set.id}/${name}`).toMatch(/^[0-9a-f]{4,5}$/);
    }
  });

  it.each(ICON_SETS)('has every $name preview icon in the catalogue', async (set) => {
    const glyphs = await loadIconGlyphs(set.id);
    for (const icon of set.sample) expect(glyphs[icon], `${set.id}/${icon}`).toBeTruthy();
  });
});

describe('the icons export', () => {
  it('names the page the plugin builds', async () => {
    expect(ICONS_PAGE).toBe('Icons Library');
    expect((await buildIconsExport(withIcons(ONE))).page).toBe(ICONS_PAGE);
  });

  it.each(SELECTIONS)('carries every set with %s selected, so the choice stays open', async (_label, selection) => {
    // Whether a page of components gets built is an import-time decision, and exporting only the
    // adopted sets would take it away before anyone saw the dialog.
    const exported = await buildIconsExport(withIcons(selection));
    expect(exported.sets.map((set) => set.id)).toEqual(['phosphor', 'lucide']);
    for (const set of exported.sets) {
      expect(set.icons).toHaveLength(iconCount(set.id));
      expect(set.selected).toBe(selection.some((choice) => choice.set === set.id));
      expect(set.familyVariable).toBe(set.selected ? iconFamilyVariable(set.id) : null);
    }
  });

  it('travels as its own file, so the icons can be imported alone', async () => {
    const file = await createIconsExportFile(withIcons(NONE));
    expect(file.filename).toBe(ICONS_EXPORT_FILENAME);
    expect((file.data as { format: string }).format).toBe('hertls.figma-icons/1');
  });

  it('draws an adopted set at its chosen weight and an unadopted one at its default', async () => {
    const exported = await buildIconsExport(withIcons(BOTH));
    expect(exported.sets[0].family).toBe(resolveIconFamily({ set: 'phosphor', weight: 'bold' }));

    const neither = await buildIconsExport(withIcons(NONE));
    expect(neither.sets[0].family).toBe('Phosphor');
    expect(neither.sets.every((set) => set.selected === false)).toBe(true);
  });

  it('sorts the glyphs and says which package draws them', async () => {
    for (const set of (await buildIconsExport(withIcons(BOTH))).sets) {
      expect(set.icons).toEqual([...set.icons].sort((a, b) => a.name.localeCompare(b.name)));
      expect(set.package).toMatch(/\S/);
      expect(set.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(set.license).toMatch(/\S/);
    }
  });
});
