import { describe, expect, it } from 'vitest';
import type { TokenLibrary, VariableModeValue } from '../domain/types';
import { sampleLibrary } from '../domain/sampleLibrary';
import { SPACING_DEFINITIONS } from '../features/variables/SpacingSetupPanel';
import { SEMANTIC_COLOR_DEFINITIONS } from '../features/variables/SemanticSetupPanel';
import { buildSyncedLibrary } from './syncedLibrary';

const library = buildSyncedLibrary(sampleLibrary);
const { styles, bindings } = library;

function findVariable(collectionName: string, variableName: string) {
  return library.variables.collections
    .find((collection) => collection.name === collectionName)
    ?.variables.find((variable) => variable.name === variableName);
}

/** Resolves a consumable-tier variable's base mode down to the primitive value it aliases. */
function resolveBaseValue(collectionName: string, variableName: string): VariableModeValue | undefined {
  const collection = library.variables.collections.find((candidate) => candidate.name === collectionName);
  const variable = collection?.variables.find((candidate) => candidate.name === variableName);
  if (!collection || !variable) return undefined;
  const value = variable.valuesByMode[collection.modes[0].id];
  if (typeof value === 'object' && value !== null && 'type' in value) {
    const alias = value as { collectionName: string; variableName: string };
    return resolveBaseValue(alias.collectionName, alias.variableName);
  }
  return value;
}

function propertiesFor(styleKind: string, styleName: string): Map<string, (typeof bindings)[number]> {
  return new Map(
    bindings.filter((binding) => binding.styleKind === styleKind && binding.styleName === styleName).map((b) => [b.property, b])
  );
}

describe('bindings resolve', () => {
  it('names a style that exists', () => {
    const kinds: Record<string, Set<string>> = {
      PAINT: new Set(styles.paint.map((s) => s.name)),
      TEXT: new Set(styles.text.map((s) => s.name)),
      EFFECT: new Set(styles.effect.map((s) => s.name)),
      GRID: new Set(styles.grid.map((s) => s.name))
    };
    const missing = bindings.filter((b) => !kinds[b.styleKind].has(b.styleName)).map((b) => `${b.styleKind} ${b.styleName}`);
    expect(missing).toEqual([]);
  });

  it('names a variable that exists', () => {
    const missing = bindings
      .filter((b) => !findVariable(b.collectionName, b.variableName))
      .map((b) => `${b.styleName}.${b.property} -> ${b.collectionName}/${b.variableName}`);
    expect(missing).toEqual([]);
  });

  it('binds only the consumable tier, never Primitives', () => {
    const offenders = bindings
      .filter((b) => !['Semantic', 'Spacing', 'Brand'].includes(b.collectionName))
      .map((b) => `${b.styleName}.${b.property} -> ${b.collectionName}`);
    expect(offenders).toEqual([]);
  });

  it('matches the variable type to the bound property', () => {
    const offenders = bindings
      .filter((b) => {
        const variable = findVariable(b.collectionName, b.variableName)!;
        // Three property classes, three variable types: a colour, a typeface name, a number.
        if (/(^|\.)color$/.test(b.property)) return variable.resolvedType !== 'COLOR';
        if (b.property === 'fontFamily') return variable.resolvedType !== 'STRING';
        return variable.resolvedType !== 'FLOAT';
      })
      .map((b) => `${b.styleName}.${b.property}`);
    expect(offenders).toEqual([]);
  });

  it('uses a unique id per binding', () => {
    expect(new Set(bindings.map((b) => b.id)).size).toBe(bindings.length);
  });
});

describe('paint styles', () => {
  it('binds the colour of every paint style', () => {
    const unbound = styles.paint
      .filter((style) => ![...propertiesFor('PAINT', style.name).keys()].some((p) => /(^|\.)color$/.test(p)))
      .map((style) => style.name);
    expect(unbound).toEqual([]);
  });

  it('binds each paint style to a distinct semantic role', () => {
    const targets = bindings.filter((b) => b.styleKind === 'PAINT').map((b) => b.variableName);
    expect(new Set(targets).size).toBe(targets.length);
  });
});

describe('text styles', () => {
  it('covers every role in the type ramp', () => {
    const ramp = SPACING_DEFINITIONS.filter((d) => d.name.startsWith('font-size/')).map((d) => d.name);
    const bound = bindings.filter((b) => b.styleKind === 'TEXT' && b.property === 'fontSize').map((b) => b.variableName);
    expect([...ramp].sort()).toEqual([...bound].sort());
  });

  it('binds font size and line height on every style', () => {
    const offenders: string[] = [];
    for (const style of styles.text) {
      const props = propertiesFor('TEXT', style.name);
      for (const property of ['fontSize', 'lineHeight']) if (!props.has(property)) offenders.push(`${style.name}.${property}`);
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the literal style value in step with the token it binds', () => {
    // A style whose literal size drifts from its bound token silently wins in Figma's UI.
    const drift: string[] = [];
    for (const style of styles.text) {
      const props = propertiesFor('TEXT', style.name);
      const size = props.get('fontSize')!;
      const lineHeight = props.get('lineHeight')!;
      if (resolveBaseValue(size.collectionName, size.variableName) !== style.fontSize) {
        drift.push(`${style.name}.fontSize ${style.fontSize} vs ${size.variableName}`);
      }
      if (resolveBaseValue(lineHeight.collectionName, lineHeight.variableName) !== style.lineHeight) {
        drift.push(`${style.name}.lineHeight ${style.lineHeight} vs ${lineHeight.variableName}`);
      }
    }
    expect(drift).toEqual([]);
  });
});

describe('effect and grid styles', () => {
  it('covers every elevation level that renders a shadow', () => {
    const levels = SPACING_DEFINITIONS.filter((d) => d.name.startsWith('blur/elevation/'));
    expect(styles.effect.length).toBe(levels.length);
  });

  it('binds the blur radius of every effect style', () => {
    const offenders = styles.effect
      .filter((style) => ![...propertiesFor('EFFECT', style.name).keys()].some((p) => p.endsWith('.radius')))
      .map((style) => style.name);
    expect(offenders).toEqual([]);
  });

  it('binds the shadow colour of every effect style', () => {
    const offenders = styles.effect
      .filter((style) => ![...propertiesFor('EFFECT', style.name).keys()].some((p) => /(^|\.)color$/.test(p)))
      .map((style) => style.name);
    expect(offenders).toEqual([]);
  });

  it('keeps the fallback shadow alpha in step with the token it binds', () => {
    // The rgb comes from the generated neutral ramp, so pinning it in a static fixture
    // would couple the fixture to the ramp algorithm. Alpha is the part a designer authors.
    const drift: string[] = [];
    for (const style of styles.effect) {
      const colour = propertiesFor('EFFECT', style.name).get('effects[0].color')!;
      const resolved = resolveBaseValue(colour.collectionName, colour.variableName);
      const alpha = typeof resolved === 'object' && resolved !== null && 'a' in resolved ? (resolved as { a: number }).a : undefined;
      if (alpha !== style.effect.color?.a) drift.push(`${style.name}: ${style.effect.color?.a} vs ${colour.variableName} (${alpha})`);
    }
    expect(drift).toEqual([]);
  });

  it('scopes every shadow colour token to effects only', () => {
    const shadowTokens = SEMANTIC_COLOR_DEFINITIONS.filter((d) => d.name.startsWith('color/shadow/'));
    expect(shadowTokens.length).toBeGreaterThan(0);
    for (const token of shadowTokens) expect(token.scopes, token.name).toEqual(['EFFECT_COLOR']);
  });

  it('keeps the literal blur radius in step with the token it binds', () => {
    const drift: string[] = [];
    for (const style of styles.effect) {
      const radius = propertiesFor('EFFECT', style.name).get('effects[0].radius')!;
      if (resolveBaseValue(radius.collectionName, radius.variableName) !== style.effect.radius) {
        drift.push(`${style.name}: ${style.effect.radius} vs ${radius.variableName}`);
      }
    }
    expect(drift).toEqual([]);
  });

  it('never declares a grid binding, because Figma exposes no API for one', () => {
    // Verified against the Plugin API: GridStyle has no setBoundVariable, so a GRID
    // binding would sit in the payload and silently never apply.
    expect(bindings.filter((b) => b.styleKind === 'GRID')).toEqual([]);
  });

  it('declares grid margins with an alignment Figma accepts', () => {
    // Figma rejects the whole layoutGrids assignment if `offset` appears on a CENTER grid,
    // and rejects `sectionSize` on a STRETCH one.
    const offenders: string[] = [];
    for (const style of styles.grid) {
      const { pattern, alignment, offset, sectionSize } = style.layoutGrid;
      const isRowsOrColumns = pattern === 'COLUMNS' || pattern === 'ROWS';
      if (offset !== undefined && isRowsOrColumns && !['MIN', 'MAX', 'STRETCH'].includes(alignment ?? 'CENTER')) {
        offenders.push(`${style.name}: offset with ${alignment ?? 'CENTER'}`);
      }
      if (sectionSize !== undefined && alignment === 'STRETCH') offenders.push(`${style.name}: sectionSize with STRETCH`);
    }
    expect(offenders).toEqual([]);
  });

  it('takes every grid measurement from the spacing scale', () => {
    // Grids cannot bind, so the only thing keeping them honest is that their literals
    // still resolve to a numeric role in Semantic.
    const spacingValues = new Set(
      SPACING_DEFINITIONS.map((definition) => resolveBaseValue('Semantic', definition.name)).filter((v) => typeof v === 'number')
    );
    const offenders: string[] = [];
    for (const style of styles.grid) {
      for (const measurement of [style.layoutGrid.gutterSize, style.layoutGrid.offset]) {
        if (measurement !== undefined && !spacingValues.has(measurement)) offenders.push(`${style.name}: ${measurement}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('binds only the style kinds Figma can actually bind', () => {
    const kinds = new Set(bindings.map((b) => b.styleKind));
    expect([...kinds].sort()).toEqual(['EFFECT', 'PAINT', 'TEXT']);
  });
});

describe('library shape', () => {
  it('keeps every style id unique across kinds', () => {
    const all = [...styles.paint, ...styles.text, ...styles.effect, ...styles.grid] as Array<{ id: string }>;
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
  });

  it('exposes the same library shape the importer validates', () => {
    const candidate = library as TokenLibrary;
    expect(candidate.styles.paint.length).toBeGreaterThan(0);
    expect(candidate.bindings.length).toBeGreaterThan(0);
  });
});
