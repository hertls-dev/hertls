import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { createInitialSystemColors } from '../features/variables/ColorRampGenerator';
import { createInitialPrimitiveGroups } from '../features/variables/PrimitiveValueEditor';
import { createColorVariables, createNumberVariables, updateScaleCollection, updateThemeCollection } from '../features/variables/PrimitiveSetupPanel';
import { createBrandVariables, createInitialBrands, updateBrandCollection } from '../features/variables/BrandSetupPanel';
import { createInitialAliasMap, createSemanticVariables, updateSemanticCollection } from '../features/variables/SemanticSetupPanel';
import { createInitialOverrides, createSpacingVariables } from '../features/variables/SpacingSetupPanel';
import { createComponentVariables, createInitialComponentMap, updateComponentCollection } from '../features/variables/ComponentSetupPanel';
import { contrastRatio, generateColorRamp } from './colorRamp';
import { validateVariableSpec } from './variableSpecRules';

/** Bases chosen to break a fixed lightness curve: very light, very dark, and achromatic. */
const HOSTILE_BASES = [
  '#2AC0EB', '#FFE600', '#B4FF00', '#F2F2F2', '#141414',
  '#0A1F5C', '#FF2D92', '#808080', '#FFFFFF', '#000000', '#FF7A00'
];

const THEMES = ['light', 'dark'] as const;

function libraryWithPrimary(hex: string) {
  const colors = createInitialSystemColors().map((role) => (role.id === 'primary' ? { ...role, hex } : role));
  const theme = updateThemeCollection(sampleLibrary, createColorVariables(colors));
  const primitives = updateScaleCollection(theme, createNumberVariables(createInitialPrimitiveGroups()));
  const brands = createInitialBrands();
  const brand = updateBrandCollection(primitives, createBrandVariables(brands), brands);
  const semantic = updateSemanticCollection(brand, [
    ...createSemanticVariables(createInitialAliasMap()),
    ...createSpacingVariables(createInitialOverrides())
  ]);
  return updateComponentCollection(semantic, createComponentVariables(createInitialComponentMap()));
}

describe('the ramp contract holds for any base colour', () => {
  it.each(HOSTILE_BASES)('clears the text contrast floors for %s', (hex) => {
    // Steps 11 and 12 are measured against step 3, the deepest surface they land on.
    const offenders: string[] = [];
    for (const theme of THEMES) {
      const ramp = generateColorRamp('color/probe', hex, theme)!;
      const surface = ramp[2].rgba;
      const eleven = contrastRatio(ramp[10].rgba, surface);
      const twelve = contrastRatio(ramp[11].rgba, surface);
      if (eleven < 4.5) offenders.push(`${theme} step 11: ${eleven.toFixed(2)}`);
      if (twelve < 7) offenders.push(`${theme} step 12: ${twelve.toFixed(2)}`);
    }
    expect(offenders).toEqual([]);
  });

  it.each(HOSTILE_BASES)('keeps step 11 and step 12 distinct for %s', (hex) => {
    // Two steps rendering to one 8-bit value is not a scale, however legible each one is.
    for (const theme of THEMES) {
      const ramp = generateColorRamp('color/probe', hex, theme)!;
      expect(ramp[10].hex, `${hex} ${theme}`).not.toBe(ramp[11].hex);
    }
  });

  it.each(HOSTILE_BASES)('raises no contrast error anywhere in the library for %s', (hex) => {
    const errors = validateVariableSpec(libraryWithPrimary(hex), 'en')
      .filter((check) => check.severity === 'error')
      .map((check) => check.detail);
    expect(errors).toEqual([]);
  });

  it('leaves a passing step where the curve put it instead of solving it down', () => {
    // The floors only ever raise contrast. Solving to an exact target would have pulled the
    // current cyan's step 11 from 6.15 down to 4.8.
    const ramp = generateColorRamp('color/primary', '#2AC0EB', 'light')!;
    expect(contrastRatio(ramp[10].rgba, ramp[2].rgba)).toBeGreaterThan(6);
  });

  it('keeps the shipped ramps byte-identical to what the Figma file holds', () => {
    const ramp = generateColorRamp('color/primary', '#2AC0EB', 'light')!;
    expect(ramp[8].hex).toBe('#2AC0EB');
    expect(ramp[10].hex).toBe('#165F75');
    expect(ramp[11].hex).toBe('#042C38');
  });
});
