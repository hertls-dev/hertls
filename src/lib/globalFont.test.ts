import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { FONT_FAMILY_VARIABLE, deriveFontFamily } from '../features/variables/FontFamilyEditor';
import { SEMANTIC_TYPEFACE_DEFINITIONS } from '../features/variables/SemanticSetupPanel';
import { PRIMITIVE_GROUPS } from '../features/variables/PrimitiveValueEditor';
import { SPACING_DEFINITIONS } from '../features/variables/SpacingSetupPanel';
import { applyGlobalFont } from './globalFont';
import { buildSyncedLibrary } from './syncedLibrary';
import { findCollection } from './derive';

const library = buildSyncedLibrary(sampleLibrary);
const scale = findCollection(library, 'SCALE')!;
const semantic = findCollection(library, 'SEMANTIC')!;

const groupTokens = (id: string) =>
  PRIMITIVE_GROUPS.find((group) => group.id === id)!.tokens.map((token) => token[0] as string);

describe('the type ramp reaches display sizes', () => {
  it('carries the same steps on font size and line height', () => {
    const sizes = groupTokens('fontSize').map((name) => name.replace('font-size/', ''));
    const leading = groupTokens('lineHeight').map((name) => name.replace('line-height/', ''));

    expect(sizes).toEqual(leading);
    expect(sizes.slice(-3)).toEqual(['4xl', '5xl', 'display']);
  });

  it('keeps the scale monotonic, with display the largest step', () => {
    for (const group of ['fontSize', 'lineHeight'] as const) {
      const values = PRIMITIVE_GROUPS.find((candidate) => candidate.id === group)!.tokens.map(
        (token) => token[1] as number
      );
      const sorted = [...values].sort((a, b) => a - b);
      expect(values, group).toEqual(sorted);
    }
  });

  it('tightens leading as the type grows', () => {
    const sizes = PRIMITIVE_GROUPS.find((group) => group.id === 'fontSize')!.tokens;
    const leading = PRIMITIVE_GROUPS.find((group) => group.id === 'lineHeight')!.tokens;
    const ratios = sizes.map((token, index) => (leading[index][1] as number) / (token[1] as number));

    expect(ratios[ratios.length - 1]).toBeLessThan(ratios[0]);
    // Even the largest step keeps descenders clear of the line below.
    expect(Math.min(...ratios)).toBeGreaterThan(1.05);
  });

  it('gives every new primitive step a semantic role and a text style', () => {
    const roles = SPACING_DEFINITIONS.map((definition) => definition.name);
    expect(roles).toContain('font-size/display/sm');
    expect(roles).toContain('font-size/display/md');
    expect(roles).toContain('font-size/display/lg');

    const styleNames = library.styles.text.map((style) => style.name);
    expect(styleNames).toContain('Typography/Display/S');
    expect(styleNames).toContain('Typography/Display/M');
    expect(styleNames).toContain('Typography/Display/L');
  });
});

describe('the opacity ramp', () => {
  it('has ten steps, numbered by position', () => {
    expect(groupTokens('opacity')).toEqual([
      'opacity/1',
      'opacity/2',
      'opacity/3',
      'opacity/4',
      'opacity/5',
      'opacity/6',
      'opacity/7',
      'opacity/8',
      'opacity/9',
      'opacity/10'
    ]);
  });

  it('climbs without repeating, and stays inside 0 to 1', () => {
    const values = PRIMITIVE_GROUPS.find((group) => group.id === 'opacity')!.tokens.map((token) => token[1] as number);

    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(new Set(values).size).toBe(values.length);
    expect(Math.min(...values)).toBeGreaterThan(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });

  it('spaces the transparent end more finely than the opaque end', () => {
    const values = PRIMITIVE_GROUPS.find((group) => group.id === 'opacity')!.tokens.map((token) => token[1] as number);
    const gaps = values.slice(1).map((value, index) => value - values[index]);

    expect(gaps[0]).toBeLessThan(gaps[gaps.length - 1]);
  });

  it('keeps every state role on a step of the ramp', () => {
    const steps = new Set(groupTokens('opacity'));
    const roles = SPACING_DEFINITIONS.filter((definition) => definition.name.startsWith('opacity/'));

    expect(roles.length).toBeGreaterThan(0);
    for (const role of roles) {
      expect(steps.has(role.primitive), `${role.name} -> ${role.primitive}`).toBe(true);
    }
  });

  it('holds the state values the components were built against', () => {
    const valueOf = (name: string) =>
      PRIMITIVE_GROUPS.find((group) => group.id === 'opacity')!.tokens.find((token) => token[0] === name)![1];
    const roleFor = (name: string) => SPACING_DEFINITIONS.find((definition) => definition.name === name)!;

    expect(valueOf(roleFor('opacity/state/hover').primitive!)).toBe(0.08);
    expect(valueOf(roleFor('opacity/state/pressed').primitive!)).toBe(0.12);
    expect(valueOf(roleFor('opacity/state/disabled').primitive!)).toBe(0.4);
    expect(valueOf(roleFor('opacity/surface/scrim').primitive!)).toBe(0.56);
  });
});

describe('the global typeface', () => {
  it('is one STRING primitive scoped to FONT_FAMILY', () => {
    const variable = scale.variables.find((candidate) => candidate.name === FONT_FAMILY_VARIABLE)!;

    expect(variable).toBeDefined();
    expect(variable.resolvedType).toBe('STRING');
    expect(variable.scopes).toEqual(['FONT_FAMILY']);
    expect(variable.valuesByMode.value).toBe('Inter');
  });

  it('is aliased by a semantic role, so styles never bind the primitive', () => {
    const role = semantic.variables.find((candidate) => candidate.name === SEMANTIC_TYPEFACE_DEFINITIONS[0].name)!;

    expect(role.resolvedType).toBe('STRING');
    // The same alias in every density mode: a typeface does not vary with density.
    for (const mode of semantic.modes) {
      expect(role.valuesByMode[mode.id]).toEqual({
        type: 'VARIABLE_ALIAS',
        collectionName: 'Scale',
        variableName: FONT_FAMILY_VARIABLE
      });
    }
  });

  it('is bound by every text style, which is what makes it global', () => {
    const bound = new Set(
      library.bindings
        .filter((binding) => binding.styleKind === 'TEXT' && binding.property === 'fontFamily')
        .map((binding) => binding.styleName)
    );

    expect([...bound].sort()).toEqual(library.styles.text.map((style) => style.name).sort());
    for (const binding of library.bindings.filter((candidate) => candidate.property === 'fontFamily')) {
      expect(binding.collectionName).toBe('Semantic');
    }
  });

  it('rewrites every text style when the font changes, and reads back', () => {
    const changed = applyGlobalFont(library, 'Poppins');

    expect(changed.styles.text.every((style) => style.fontFamily === 'Poppins')).toBe(true);
    expect(changed.styles.text).toHaveLength(library.styles.text.length);
    // Bindings are not duplicated when they already exist.
    expect(changed.bindings).toHaveLength(library.bindings.length);
  });

  it('reads the choice back out of the library', () => {
    const scaleVariables = scale.variables.map((variable) =>
      variable.name === FONT_FAMILY_VARIABLE ? { ...variable, valuesByMode: { value: 'Space Grotesk' } } : variable
    );
    const edited = {
      ...library,
      variables: {
        ...library.variables,
        collections: library.variables.collections.map((collection) =>
          collection.role === 'SCALE' ? { ...collection, variables: scaleVariables } : collection
        )
      }
    };

    expect(deriveFontFamily(edited)).toBe('Space Grotesk');
    expect(deriveFontFamily(sampleLibrary)).toBe('Inter');
  });

  it('refuses to blank the typeface', () => {
    expect(applyGlobalFont(library, '   ')).toBe(library);
  });
});
