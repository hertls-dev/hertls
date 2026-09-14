import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { createInitialSystemColors } from '../features/variables/ColorRampGenerator';
import { createInitialPrimitiveGroups } from '../features/variables/PrimitiveValueEditor';
import { createColorVariables, createNumberVariables, updateScaleCollection, updateThemeCollection } from '../features/variables/PrimitiveSetupPanel';
import { createInitialAliasMap, createSemanticVariables, updateSemanticCollection } from '../features/variables/SemanticSetupPanel';
import { generateColorRamp } from './colorRamp';
import { buildSyncedLibrary } from './syncedLibrary';
import { validateVariableSpec } from './variableSpecRules';

describe('the state the app opens on', () => {
  it('raises no spec-gate error before the user touches anything', () => {
    // App seeds from buildSyncedLibrary for this reason: the raw starter's styles and
    // bindings point at tokens the panels have yet to create.
    const checks = validateVariableSpec(buildSyncedLibrary(sampleLibrary), 'en');
    expect(checks.filter((check) => check.severity === 'error').map((check) => check.detail)).toEqual([]);
  });

  it('gives every starter primitive an explicit scope', () => {
    const primitives = sampleLibrary.variables.collections.find((c) => c.role === 'THEME')!;
    const unscoped = primitives.variables.filter((v) => v.scopes.length === 0).map((v) => v.name);
    expect(unscoped).toEqual([]);
  });

  it('ships no Spacing collection now that the numeric roles live in Semantic', () => {
    // Density is Semantic's mode axis; a leftover Spacing collection would break the order.
    expect(sampleLibrary.variables.collections.map((c) => c.role)).not.toContain('SPACING');
  });
});

describe('an unparseable base colour', () => {
  const colors = createInitialSystemColors().map((color) => (color.id === 'primary' ? { ...color, base: '#zzz' } : color));

  it('produces no ramp at all rather than a partial one', () => {
    expect(generateColorRamp('color/primary', '#zzz')).toBeNull();
  });

  it('silently drops a whole ramp if it ever reaches a sync', () => {
    // Twelve steps plus the measured on-colour.
    const good = createColorVariables(createInitialSystemColors()).length;
    const bad = createColorVariables(colors).length;
    expect(good - bad).toBe(13);
  });

  it('is caught by the spec gate instead of shipping dangling aliases to Figma', () => {
    const broken = updateSemanticCollection(
      updateScaleCollection(
        updateThemeCollection(buildSyncedLibrary(sampleLibrary), createColorVariables(colors)),
        createNumberVariables(createInitialPrimitiveGroups())
      ),
      createSemanticVariables(createInitialAliasMap())
    );
    const dangling = validateVariableSpec(broken, 'en').filter(
      (check) => check.severity === 'error' && /which does not exist/.test(check.detail)
    );
    expect(dangling.length).toBeGreaterThan(0);
  });
});

describe('alias target validation', () => {
  it('rejects an alias whose collection is right but whose variable is missing', () => {
    const library = buildSyncedLibrary(sampleLibrary);
    const tampered = {
      ...library,
      variables: {
        ...library.variables,
        collections: library.variables.collections.map((collection) =>
          collection.role !== 'SEMANTIC'
            ? collection
            : {
                ...collection,
                variables: collection.variables.map((variable, index) =>
                  index !== 0
                    ? variable
                    : {
                        ...variable,
                        valuesByMode: {
                          ...variable.valuesByMode,
                          light: { type: 'VARIABLE_ALIAS' as const, collectionName: 'Theme', variableName: 'color/does-not-exist' }
                        }
                      }
                )
              }
        )
      }
    };
    const errors = validateVariableSpec(tampered, 'en').filter((check) => check.severity === 'error');
    expect(errors.some((check) => /color\/does-not-exist/.test(check.detail))).toBe(true);
  });
});
