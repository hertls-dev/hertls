import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { buildSyncedLibrary } from './syncedLibrary';
import { validateVariableSpec } from './variableSpecRules';
import { applyGeneratedSeeds, createInitialSystemColors } from '../features/variables/ColorRampGenerator';

/**
 * This rule used to fire on all seventeen ramps, healthy ones included.
 *
 * It tested every adjacent pair against 1.1:1, and the curve deliberately puts the surface steps
 * close together — 1->2 lands at 1.06 and 2->3 at 1.08 for every seed in both themes. Those are
 * layering distinctions, meant to be felt rather than told apart, so the rule was reporting the
 * design. Seventeen identical warnings is the same as none: the one that mattered, a black seed
 * rendering steps 9 and 10 as the same colour, was the third clause of the fourth of them.
 *
 * Selectivity is the whole point of the change, so it is what these tests hold.
 */
function roomChecks(seedHex?: string) {
  const colors = seedHex ? applyGeneratedSeeds(createInitialSystemColors(), seedHex, 'balanced')! : createInitialSystemColors();
  return validateVariableSpec(buildSyncedLibrary(sampleLibrary, colors), 'en').filter((check) =>
    check.title.includes('room for its steps')
  );
}

const warningsFor = (seedHex?: string) =>
  roomChecks(seedHex)
    .filter((check) => check.severity === 'warning')
    .map((check) => check.title.split(' ')[0]);

describe('the rule stays quiet about ramps that are fine', () => {
  it.each(['#0066FF', '#00875A', '#D92D20', '#FFE600', '#B4FF00'])('says nothing about a healthy %s system', (hex) => {
    expect(warningsFor(hex)).toEqual([]);
  });

  it('still checks every ramp rather than checking fewer of them', () => {
    // Quiet because nothing is wrong, not because the rule stopped looking.
    expect(roomChecks('#0066FF').length).toBeGreaterThanOrEqual(17);
  });

  it('does not call the surface steps a collapse, because that is where the curve wants them', () => {
    const passing = roomChecks('#0066FF').filter((check) => check.severity === 'pass');
    expect(passing.length).toBe(roomChecks('#0066FF').length);
  });
});

describe('the rule names the ramps that have genuinely run out of room', () => {
  it('reports the two seeds pinned at the end of the scale, and only their own ramp', () => {
    expect(warningsFor('#000000')).toEqual(['color/primary']);
    expect(warningsFor('#FFFFFF')).toEqual(['color/primary']);
  });

  it('reports the shipped ink neutral, whose light tail cannot spread', () => {
    // #11111B put at step 9 leaves steps 10-12 nowhere to go, so `content/secondary` and
    // `content/primary` cannot be told apart. The ramp still generates; this is what makes the
    // trade-off visible so the call to reseed stays the designer's.
    expect(warningsFor()).toEqual(['color/neutral']);
  });

  it('says which two steps, and what is wrong with them', () => {
    const detail = roomChecks('#000000').find((check) => check.severity === 'warning')!.detail;
    expect(detail).toContain('color/primary/9');
    expect(detail).toContain('color/primary/10');
    expect(detail).toContain('are both #000000');
    expect(detail).toContain('names with nothing behind them');
  });

  it('distinguishes a state nobody can see from two tokens holding one value', () => {
    const flat = roomChecks().find((check) => check.severity === 'warning')!.detail;
    expect(flat).toContain('changes by only');
    expect(flat).toContain('a state that does not exist');
  });
});

describe('the alpha ramp is one colour at six opacities, and that is not a defect', () => {
  it('does not report the neutral alpha ramp on any seed', () => {
    // Comparing colours without their alpha made these six read as six copies of one token —
    // a warning on every palette, for the one ramp whose whole purpose is a single hue.
    for (const hex of [undefined, '#0066FF', '#000000', '#FFFFFF', '#D92D20']) {
      expect(warningsFor(hex), String(hex)).not.toContain('color/neutral-alpha');
    }
  });

  it('checks it rather than skipping it', () => {
    expect(roomChecks('#0066FF').some((check) => check.title.startsWith('color/neutral-alpha'))).toBe(true);
  });
});
