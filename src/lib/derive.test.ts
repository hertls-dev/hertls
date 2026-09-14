import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { createInitialSystemColors, deriveSystemColors } from '../features/variables/ColorRampGenerator';
import { BASE_RAMP_STEP, generateColorRamp } from './colorRamp';
import { createInitialPrimitiveGroups, derivePrimitiveGroups } from '../features/variables/PrimitiveValueEditor';
import { createColorVariables, createNumberVariables, updateScaleCollection, updateThemeCollection } from '../features/variables/PrimitiveSetupPanel';
import { createInitialAliasMap, createSemanticVariables, deriveAliasMap, updateSemanticCollection, upsertSemanticVariables } from '../features/variables/SemanticSetupPanel';
import { createInitialOverrides, createSpacingVariables, deriveOverrides } from '../features/variables/SpacingSetupPanel';
import { createBrandVariables, createInitialBrands, deriveBrandOverrides, deriveBrands, updateBrandCollection } from '../features/variables/BrandSetupPanel';
import { createComponentVariables, createInitialComponentMap, deriveComponentMap, updateComponentCollection } from '../features/variables/ComponentSetupPanel';
import { buildSyncedLibrary } from './syncedLibrary';

const synced = buildSyncedLibrary(sampleLibrary);

describe('panel state survives a round trip through the library', () => {
  it('recovers the numeric scales a designer edited', () => {
    const edited = createInitialPrimitiveGroups().map((group) =>
      group.id !== 'space' ? group : { ...group, tokens: group.tokens.map((t) => (t.name === 'space/4' ? { ...t, value: 18 } : t)) }
    );
    const library = updateScaleCollection(
      updateThemeCollection(synced, createColorVariables(createInitialSystemColors())),
      createNumberVariables(edited)
    );
    const recovered = derivePrimitiveGroups(library);
    expect(recovered.find((g) => g.id === 'space')!.tokens.find((t) => t.name === 'space/4')!.value).toBe(18);
  });

  it('recovers an edited base hex through the ramp', () => {
    const edited = createInitialSystemColors().map((c) => (c.id === 'primary' ? { ...c, base: '#123456' } : c));
    const library = updateScaleCollection(
      updateThemeCollection(synced, createColorVariables(edited)),
      createNumberVariables(createInitialPrimitiveGroups())
    );
    expect(deriveSystemColors(library).find((c) => c.id === 'primary')!.base).toBe('#123456');
  });

  it('recovers the step a semantic role was re-pointed at', () => {
    const edited = { ...createInitialAliasMap() };
    edited['color/surface/default'] = 'color/neutral/3';
    const library = updateSemanticCollection(synced, upsertSemanticVariables(synced, createSemanticVariables(edited)));
    expect(deriveAliasMap(library)['color/surface/default']).toBe('color/neutral/3');
  });

  it('recovers spacing aliases and density overrides', () => {
    const edited = { ...createInitialOverrides() };
    edited['space/component/padding-md'] = { primitive: 'space/6', compact: 7, comfortable: 29 };
    const library = updateSemanticCollection(synced, upsertSemanticVariables(synced, createSpacingVariables(edited)));
    expect(deriveOverrides(library)['space/component/padding-md']).toEqual({ primitive: 'space/6', compact: 7, comfortable: 29 });
  });

  it('recovers the product list and the ramp each product chose', () => {
    const brands = [
      { id: 'brand-1', name: 'Atlas', ramp: 'color/primary' },
      { id: 'brand-2', name: 'Beacon', ramp: 'color/info' }
    ];
    const library = updateBrandCollection(synced, createBrandVariables(brands), brands);
    expect(deriveBrands(library)).toEqual(brands);
  });

  it('recovers a per-product override without mistaking it for the ramp default', () => {
    const brands = createInitialBrands();
    const overrides = { 'brand/accent/bg': { [brands[0].id]: 'color/warning/9' } };
    const library = updateBrandCollection(synced, createBrandVariables(brands, overrides), brands);
    expect(deriveBrandOverrides(library, brands)).toEqual(overrides);
  });

  it('recovers component targets together with the collection they came from', () => {
    const edited = { ...createInitialComponentMap() };
    edited['card/base/bg'] = { source: 'Semantic', target: 'color/surface/sunken' };
    const library = updateComponentCollection(synced, createComponentVariables(edited));
    expect(deriveComponentMap(library)['card/base/bg']).toEqual({ source: 'Semantic', target: 'color/surface/sunken' });
  });

  it('is lossless for an untouched library', () => {
    expect(deriveAliasMap(synced)).toEqual(createInitialAliasMap());
    expect(deriveOverrides(synced)).toEqual(createInitialOverrides());
    expect(deriveBrands(synced)).toEqual(createInitialBrands());
    expect(deriveBrandOverrides(synced, createInitialBrands())).toEqual({});
    expect(deriveComponentMap(synced)).toEqual(createInitialComponentMap());
    expect(derivePrimitiveGroups(synced)).toEqual(createInitialPrimitiveGroups());
  });
});

describe('derivation falls back rather than inventing', () => {
  const empty = { ...synced, variables: { ...synced.variables, collections: [] } };

  it('returns the defaults when the collection is absent', () => {
    expect(deriveAliasMap(empty)).toEqual(createInitialAliasMap());
    expect(deriveOverrides(empty)).toEqual(createInitialOverrides());
    expect(deriveBrands(empty)).toEqual(createInitialBrands());
    expect(deriveComponentMap(empty)).toEqual(createInitialComponentMap());
    expect(deriveSystemColors(empty)).toEqual(createInitialSystemColors());
    expect(derivePrimitiveGroups(empty)).toEqual(createInitialPrimitiveGroups());
  });

  it('ignores a component alias pointing outside the consumable tier', () => {
    const tampered = updateComponentCollection(synced, createComponentVariables(createInitialComponentMap())).variables.collections;
    const library = {
      ...synced,
      variables: {
        ...synced.variables,
        collections: tampered.map((collection) =>
          collection.role !== 'COMPONENT'
            ? collection
            : {
                ...collection,
                variables: collection.variables.map((variable, index) =>
                  index !== 0
                    ? variable
                    : {
                        ...variable,
                        valuesByMode: {
                          default: { type: 'VARIABLE_ALIAS' as const, collectionName: 'Theme', variableName: 'color/neutral/1' }
                        }
                      }
                )
              }
        )
      }
    };
    const first = createInitialComponentMap();
    const firstName = Object.keys(first)[0];
    expect(deriveComponentMap(library)[firstName]).toEqual(first[firstName]);
  });
});

describe('import then sync', () => {
  // The bug this replaces: panels seeded from defaults, so the first Sync after an import
  // silently overwrote every imported value with the starter's.
  const withNumbers = updateSemanticCollection(
    synced,
    upsertSemanticVariables(synced, createSpacingVariables({
      ...createInitialOverrides(),
      'space/component/gap-sm': { primitive: 'space/3', compact: 1, comfortable: 99 }
    }))
  );
  const imported = updateSemanticCollection(
    withNumbers,
    upsertSemanticVariables(withNumbers, createSemanticVariables({ ...createInitialAliasMap(), 'color/content/link': 'color/info/11' }))
  );

  it('keeps the imported values when the designer presses Sync again', () => {
    // What a remounted panel does: seed from the library it was handed, then write that back.
    const afterSemanticSync = updateSemanticCollection(imported, upsertSemanticVariables(imported, createSemanticVariables(deriveAliasMap(imported))));
    const afterSpacingSync = updateSemanticCollection(afterSemanticSync, upsertSemanticVariables(afterSemanticSync, createSpacingVariables(deriveOverrides(afterSemanticSync))));

    expect(deriveAliasMap(afterSpacingSync)['color/content/link']).toBe('color/info/11');
    expect(deriveOverrides(afterSpacingSync)['space/component/gap-sm']).toEqual({
      primitive: 'space/3',
      compact: 1,
      comfortable: 99
    });
  });

  it('would have lost them had the panels stayed on their defaults', () => {
    const clobbered = updateSemanticCollection(imported, upsertSemanticVariables(imported, createSemanticVariables(createInitialAliasMap())));
    expect(deriveAliasMap(clobbered)['color/content/link']).not.toBe('color/info/11');
  });
});

describe('the base ramp step', () => {
  const ramp = generateColorRamp('color/probe', '#123456')!;

  it('is the step generateColorRamp actually marks as the base', () => {
    // deriveSystemColors reads a hex back out of this step. If the generator ever moved its
    // base and this constant did not follow, every imported hex would silently come back
    // as a neighbouring ramp step instead.
    const marked = ramp.filter((step) => step.isBase);
    expect(marked).toHaveLength(1);
    expect(marked[0].step).toBe(BASE_RAMP_STEP);
  });

  it('carries the exact hex the designer typed', () => {
    expect(ramp.find((step) => step.step === BASE_RAMP_STEP)!.hex).toBe('#123456');
  });

  it('is the step deriveSystemColors reads, for every role', () => {
    const edited = createInitialSystemColors().map((role) => ({ ...role, base: '#ABCDEF' }));
    const library = updateScaleCollection(
      updateThemeCollection(synced, createColorVariables(edited)),
      createNumberVariables(createInitialPrimitiveGroups())
    );
    // Strip the base step from every ramp: derivation must fall back, never pick a neighbour.
    const stripped = {
      ...library,
      variables: {
        ...library.variables,
        collections: library.variables.collections.map((collection) =>
          collection.role !== 'THEME'
            ? collection
            : { ...collection, variables: collection.variables.filter((v) => !v.name.endsWith(`/${BASE_RAMP_STEP}`)) }
        )
      }
    };
    expect(deriveSystemColors(library).every((role) => role.base === '#ABCDEF')).toBe(true);
    expect(deriveSystemColors(stripped)).toEqual(createInitialSystemColors());
  });
});
