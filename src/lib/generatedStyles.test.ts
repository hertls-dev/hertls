import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { buildSyncedLibrary } from './syncedLibrary';
import { applyGeneratedStyles, colorRoleFamily, generateStyles, listColorFamilies } from './generatedStyles';
import { applyGlobalFont } from './globalFont';
import { validateVariableSpec } from './variableSpecRules';

const library = buildSyncedLibrary(sampleLibrary);
const allFamilies = listColorFamilies(library).map((entry) => entry.family);
const generated = generateStyles(library, allFamilies, 'Inter');

/** Walks the alias chain the way the generator has to, so the test measures the same thing. */
function resolveThroughAliases(variableName: string, collectionName = 'Semantic'): unknown {
  const collection = library.variables.collections.find((candidate) => candidate.name === collectionName)!;
  const variable = collection.variables.find((candidate) => candidate.name === variableName)!;
  const value = variable.valuesByMode[collection.modes[0].id];
  if (typeof value === 'object' && value !== null && 'type' in value && value.type === 'VARIABLE_ALIAS') {
    return resolveThroughAliases(value.variableName, value.collectionName);
  }
  return value;
}

function semanticColorRoles(): string[] {
  const semantic = library.variables.collections.find((collection) => collection.role === 'SEMANTIC')!;
  return semantic.variables.filter((variable) => variable.resolvedType === 'COLOR').map((variable) => variable.name);
}

describe('the styles layer covers the roles it is derived from', () => {
  it('publishes a paint style for every colour role that is not a shadow', () => {
    const bound = new Set(
      generated.bindings.filter((binding) => binding.styleKind === 'PAINT').map((binding) => binding.variableName)
    );
    // Before the styles were generated, 17 of these 79 roles had a paint style and no rule said
    // which 17. Anything a designer can bind a layer to should be reachable from the picker too.
    const missing = semanticColorRoles().filter((role) => !role.startsWith('color/shadow/') && !bound.has(role));
    expect(missing).toEqual([]);
  });

  it('leaves the shadow roles to the effect styles that own them', () => {
    const paintTargets = generated.bindings
      .filter((binding) => binding.styleKind === 'PAINT')
      .map((binding) => binding.variableName);
    expect(paintTargets.filter((role) => role.startsWith('color/shadow/'))).toEqual([]);

    const effectColours = generated.bindings
      .filter((binding) => binding.styleKind === 'EFFECT' && binding.property.endsWith('.color'))
      .map((binding) => binding.variableName);
    expect(effectColours.every((role) => role.startsWith('color/shadow/'))).toBe(true);
  });

  it('gives every style a binding, and every binding a style', () => {
    const styleNames = new Set([...generated.paint, ...generated.text, ...generated.effect].map((style) => style.name));
    const boundNames = new Set(generated.bindings.map((binding) => binding.styleName));
    expect([...styleNames].filter((name) => !boundNames.has(name))).toEqual([]);
    expect([...boundNames].filter((name) => !styleNames.has(name))).toEqual([]);
  });

  it('binds to Semantic and never to a primitive', () => {
    expect([...new Set(generated.bindings.map((binding) => binding.collectionName))]).toEqual(['Semantic']);
  });

  it('issues no duplicate ids', () => {
    const ids = [...generated.paint, ...generated.text, ...generated.effect].map((style) => style.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(generated.bindings.map((binding) => binding.id)).size).toBe(generated.bindings.length);
  });
});

describe('a literal never drifts from the token it falls back to', () => {
  // A semantic role is an alias by construction, so reading its value directly yields an alias
  // object. Taking a default instead is how the first draft shipped every text style at 16/24.
  it('matches every literal to the value its own binding resolves to', () => {
    // The first draft read the alias object, failed the type check and fell back to 16/24 —
    // shipping nine text styles at one size while their bindings all pointed elsewhere.
    const drift: string[] = [];
    for (const style of generated.text) {
      for (const property of ['fontSize', 'lineHeight'] as const) {
        const binding = generated.bindings.find((entry) => entry.styleName === style.name && entry.property === property)!;
        const resolved = resolveThroughAliases(binding.variableName);
        if (resolved !== style[property]) drift.push(`${style.name}.${property} ${style[property]} vs ${binding.variableName} (${resolved})`);
      }
    }
    expect(drift).toEqual([]);
    expect(new Set(generated.text.map((style) => style.fontSize)).size).toBeGreaterThan(1);
  });

  it('carries a resolved shadow colour on every effect style', () => {
    for (const style of generated.effect) {
      expect(style.effect.color, style.name).toBeDefined();
      expect(style.effect.color!.a, style.name).toBeLessThan(1);
    }
  });
});

describe('families are the one thing a designer chooses', () => {
  it('publishes only the families asked for', () => {
    const narrowed = generateStyles(library, ['surface', 'content'], 'Inter');
    const families = new Set(
      narrowed.bindings
        .filter((binding) => binding.styleKind === 'PAINT')
        .map((binding) => colorRoleFamily(binding.variableName))
    );
    expect([...families].sort()).toEqual(['content', 'surface']);
  });

  it('still publishes the text and effect styles, which no family governs', () => {
    const narrowed = generateStyles(library, [], 'Inter');
    expect(narrowed.paint).toEqual([]);
    expect(narrowed.text.length).toBe(generated.text.length);
    expect(narrowed.effect.length).toBe(generated.effect.length);
  });

  it('carries the chosen typeface into every text style', () => {
    const narrowed = generateStyles(library, [], 'Source Han Sans');
    expect(narrowed.text.every((style) => style.fontFamily === 'Source Han Sans')).toBe(true);
  });
});

describe('applying the generated styles', () => {
  const applied = applyGlobalFont(applyGeneratedStyles(library, generated), 'Inter');

  it('leaves the grid styles alone, because nothing derives them', () => {
    // Figma exposes no binding API for grid styles. There is nothing to generate, so
    // regenerating must not be a way to lose them.
    expect(applied.styles.grid).toEqual(library.styles.grid);
  });

  it('replaces rather than accumulates, so syncing twice is syncing once', () => {
    const twice = applyGeneratedStyles(applied, generateStyles(applied, allFamilies, 'Inter'));
    expect(twice.styles.paint.length).toBe(applied.styles.paint.length);
    expect(twice.bindings.filter((binding) => binding.styleKind === 'PAINT').length).toBe(
      applied.bindings.filter((binding) => binding.styleKind === 'PAINT').length
    );
  });

  it('clears the Spec Gate', () => {
    const errors = validateVariableSpec(applied, 'en')
      .filter((check) => check.severity === 'error')
      .map((check) => check.detail);
    expect(errors).toEqual([]);
  });

  it('keeps the fontFamily binding that generating the text styles replaced', () => {
    // Generating replaces every TEXT binding, the one applyGlobalFont adds included. The Spec
    // Gate calls a text style with no fontFamily binding an error, which is how this was caught.
    const bound = applied.bindings.filter((binding) => binding.styleKind === 'TEXT' && binding.property === 'fontFamily');
    expect(bound.length).toBe(applied.styles.text.length);
  });
});


describe('generating reproduces the styles the library shipped', () => {
  // The claim when this layer became generated was that text and effect styles come out exactly
  // as they were. That was checked on counts and names only, and a field slipped through: the
  // headings were generated as "Semi Bold", which is not a name Poppins has — Figma matched
  // nothing and left every heading on whatever typeface it already had, reporting it as a
  // warning the import was otherwise happy to continue past. Fields are compared now.
  const applied = applyGeneratedStyles(library, generated);

  it('matches every text style field for field', () => {
    for (const shipped of sampleLibrary.styles.text) {
      const built = applied.styles.text.find((style) => style.name === shipped.name);
      expect(built, shipped.name).toBeDefined();
      expect(
        {
          fontStyle: built!.fontStyle,
          fontSize: built!.fontSize,
          lineHeight: built!.lineHeight,
          letterSpacing: built!.letterSpacing
        },
        shipped.name
      ).toEqual({
        fontStyle: shipped.fontStyle,
        fontSize: shipped.fontSize,
        lineHeight: shipped.lineHeight,
        letterSpacing: shipped.letterSpacing
      });
    }
  });

  it('matches every effect style field for field', () => {
    // Colour is deliberately not compared. The fixture hardcoded pure black; the generator
    // resolves `color/shadow/*`, which lands on the neutral ramp's near-black — a difference of
    // 0.02 of an 8-bit channel, and the resolved value is the correct one, because a literal is
    // a fallback for the binding rather than an independent opinion. The alpha, which is the
    // part a designer authors, is checked against its token in stylesAndBindings.test.ts.

    for (const shipped of sampleLibrary.styles.effect) {
      const built = applied.styles.effect.find((style) => style.name === shipped.name);
      expect(built, shipped.name).toBeDefined();
      expect(built!.effect.type, shipped.name).toBe(shipped.effect.type);
      expect(built!.effect.radius, shipped.name).toBe(shipped.effect.radius);
      expect(built!.effect.offset, shipped.name).toEqual(shipped.effect.offset);
      expect(built!.effect.spread, shipped.name).toBe(shipped.effect.spread);
    }
  });

  it('uses only weights Figma resolves by exact name', () => {
    // Figma matches a font style by its exact string. A family's own naming wins — Poppins ships
    // "SemiBold", not "Semi Bold" — so a plausible guess fails silently. Restricting the
    // generator to the two weights the library has actually imported is what keeps that honest.
    const weights = new Set(applied.styles.text.map((style) => style.fontStyle));
    expect([...weights].sort()).toEqual(['Bold', 'Regular']);
  });
});
