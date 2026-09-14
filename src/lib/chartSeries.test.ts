import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { buildSyncedLibrary } from './syncedLibrary';
import { validateVariableSpec } from './variableSpecRules';
import { CHART_SERIES, createInitialSystemColors } from '../features/variables/ColorRampGenerator';
import { hexToOklch, hueDistance } from './oklch';

const library = buildSyncedLibrary(sampleLibrary);

function collection(role: 'THEME' | 'SEMANTIC') {
  return library.variables.collections.find((candidate) => candidate.role === role)!;
}

function aliasTargetOf(variableName: string): string | null {
  const semantic = collection('SEMANTIC');
  const variable = semantic.variables.find((candidate) => candidate.name === variableName);
  const value = variable?.valuesByMode[semantic.modes[0].id];
  return typeof value === 'object' && value !== null && 'type' in value && value.type === 'VARIABLE_ALIAS'
    ? value.variableName
    : null;
}

describe('the chart palette is eight ramps, not three steps of one', () => {
  it('gives every series its own primitive ramp', () => {
    const theme = collection('THEME');
    for (const series of CHART_SERIES) {
      const steps = theme.variables.filter((variable) => variable.name.startsWith(`color/chart-${series}/`));
      // Twelve steps plus the measured on-colour, the same shape every other ramp has.
      expect(steps.length, `color/chart-${series}`).toBe(13);
    }
  });

  it('points each series at the solid fill of its own ramp', () => {
    // Steps 9, 7 and 5 of a single ramp — the previous model — is a sequential palette wearing
    // a categorical label: it tells a reader the series are ordered, and merges them when the
    // chart is small.
    for (const series of CHART_SERIES) {
      expect(aliasTargetOf(`color/chart/series-${series}`)).toBe(`color/chart-${series}/9`);
    }
  });

  it('keeps neighbouring default series apart by hue', () => {
    const defaults = createInitialSystemColors().filter((color) => color.id.startsWith('chart-'));
    expect(defaults.length).toBe(CHART_SERIES.length);
    for (let index = 1; index < defaults.length; index += 1) {
      const gap = hueDistance(hexToOklch(defaults[index].base)!.h, hexToOklch(defaults[index - 1].base)!.h);
      expect(gap, `series ${index + 1} against ${index}`).toBeGreaterThan(20);
    }
  });

  it('raises no Spec Gate error with all eight wired', () => {
    const errors = validateVariableSpec(library, 'en')
      .filter((check) => check.severity === 'error')
      .map((check) => check.detail);
    expect(errors).toEqual([]);
  });
});

describe('the gate still catches a chart series that has come loose', () => {
  // Eight ramps is eight times the surface area for a wiring mistake, so the two checks that
  // would catch one are pinned here rather than assumed. Neither needed writing — the existing
  // alias and ramp-consumption rules already cover the new ramps — but nothing said so.
  it('reports an alias pointing at a ramp that does not exist', () => {
    const broken = structuredClone(library);
    const semantic = broken.variables.collections.find((candidate) => candidate.role === 'SEMANTIC')!;
    const variable = semantic.variables.find((candidate) => candidate.name === 'color/chart/series-5')!;
    variable.valuesByMode[semantic.modes[0].id] = {
      type: 'VARIABLE_ALIAS',
      collectionName: 'Theme',
      variableName: 'color/chart-99/9'
    };

    const errors = validateVariableSpec(broken, 'en').filter((check) => check.severity === 'error');
    expect(errors.some((check) => check.detail.includes('color/chart-99/9'))).toBe(true);
  });

  it('reports a ramp no semantic role reaches', () => {
    const orphaned = structuredClone(library);
    const semantic = orphaned.variables.collections.find((candidate) => candidate.role === 'SEMANTIC')!;
    semantic.variables = semantic.variables.filter((candidate) => candidate.name !== 'color/chart/series-7');

    const reported = validateVariableSpec(orphaned, 'en')
      .filter((check) => check.severity === 'warning')
      .map((check) => check.detail);
    expect(reported.some((detail) => detail.includes('color/chart-7') && detail.includes('aliases this ramp'))).toBe(true);
  });
});
