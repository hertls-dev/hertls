import { describe, expect, it } from 'vitest';
import {
  deriveSystemColorSeeds,
  findSeedCollisions,
  isAchromaticSeed,
  SEED_COLLISION_THRESHOLD,
  type GeneratedSystemSeeds
} from './systemColorSeed';
import { hexToOklch, hueDistance, normalizeHex } from './oklch';
import { generateColorRamp } from './colorRamp';
import { applyGeneratedSeeds, createInitialSystemColors } from '../features/variables/ColorRampGenerator';
import { buildSyncedLibrary } from './syncedLibrary';
import { sampleLibrary } from '../domain/sampleLibrary';
import { validateVariableSpec } from './variableSpecRules';

const HOSTILE_BASES = [
  '#000000', '#FFFFFF', '#808080', '#FFE600', '#B4FF00',
  '#FF2D92', '#0A1F5C', '#FF7A00', '#00FFFF', '#FF00FF',
  '#381E72', '#2AC0EB', '#E23744'
];

function hueOf(hex: string): number {
  return hexToOklch(hex)!.h;
}

function chromaOf(hex: string): number {
  return hexToOklch(hex)!.c;
}

function lightnessOf(hex: string): number {
  return hexToOklch(hex)!.l;
}

/** Quantising to eight bits moves a hue a little; anything under a degree is that, not a shift. */
const QUANTISATION_DEGREES = 1.5;

describe('the primary is the one colour the algorithm may not touch', () => {
  it.each(HOSTILE_BASES)('returns %s exactly as it came in', (hex) => {
    expect(deriveSystemColorSeeds(hex)!.primary).toBe(hex);
  });

  it('normalises the short form without re-deriving it', () => {
    expect(deriveSystemColorSeeds('#abc')!.primary).toBe('#AABBCC');
  });

  it('answers an unusable input with nothing rather than a plausible palette', () => {
    // A silent fallback would hand back a complete system for a typo, and the designer would
    // never learn the input was wrong.
    for (const input of ['#zzz', '', 'rebeccapurple', '#12345']) {
      expect(deriveSystemColorSeeds(input), input).toBeNull();
    }
  });
});

describe('the neutral is tinted, not grey', () => {
  it.each(HOSTILE_BASES)('keeps %s neutral below the chroma a colour would read at', (hex) => {
    const neutral = deriveSystemColorSeeds(hex)!.neutral;
    expect(chromaOf(neutral)).toBeLessThanOrEqual(0.018 + 0.002);
  });

  it('carries the brand hue rather than sitting on a flat grey', () => {
    const seeds = deriveSystemColorSeeds('#E23744')!;
    expect(hueDistance(hueOf(seeds.neutral), hueOf('#E23744'))).toBeLessThan(15);
    expect(chromaOf(seeds.neutral)).toBeGreaterThan(0.006 - 0.001);
  });
});

describe('a status colour means its status first and the brand second', () => {
  const BANDS: Array<[keyof GeneratedSystemSeeds, number[], number]> = [
    ['danger', [25], 10],
    ['success', [145], 10],
    ['warning', [85], 10],
    ['info', [195, 250], 10]
  ];

  it.each(HOSTILE_BASES)('holds every status hue inside its own band for %s', (hex) => {
    const seeds = deriveSystemColorSeeds(hex)!;
    for (const [role, anchors, maxShift] of BANDS) {
      const hue = hueOf(seeds[role] as string);
      const nearest = Math.min(...anchors.map((anchor) => hueDistance(hue, anchor)));
      // The brand may tint a status colour. It may not redefine it: a violet product does not
      // get a violet danger, however harmonious that would look.
      expect(nearest, `${hex} ${role} at ${hue.toFixed(1)}`).toBeLessThanOrEqual(maxShift + QUANTISATION_DEGREES);
    }
  });

  it('picks the info anchor further from the brand, so info never reads as the brand', () => {
    // A blue product whose info colour is also blue has an info state nobody sees as a state.
    const blueBrand = deriveSystemColorSeeds('#2563EB')!;
    expect(hueDistance(hueOf(blueBrand.info), 195)).toBeLessThan(hueDistance(hueOf(blueBrand.info), 250));

    const tealBrand = deriveSystemColorSeeds('#0FA3A3')!;
    expect(hueDistance(hueOf(tealBrand.info), 250)).toBeLessThan(hueDistance(hueOf(tealBrand.info), 195));
  });

  it.each(HOSTILE_BASES)('keeps every status colour usable in lightness for %s', (hex) => {
    const seeds = deriveSystemColorSeeds(hex)!;
    for (const role of ['danger', 'success', 'warning', 'info'] as const) {
      const l = lightnessOf(seeds[role]);
      // A near-black or near-white brand must not drag the status colours out of the band a
      // solid fill can work in — that is what normalising the primary's lightness is for.
      expect(l, `${hex} ${role}`).toBeGreaterThan(0.5);
      expect(l, `${hex} ${role}`).toBeLessThan(0.82);
    }
  });
});

describe('accent and secondary are harmony, and have to stay apart', () => {
  it.each(HOSTILE_BASES)('keeps accent near and secondary far for %s', (hex) => {
    const seeds = deriveSystemColorSeeds(hex)!;
    const brandHue = isAchromaticSeed(hex) ? 270 : hueOf(seeds.primary);

    const accentGap = hueDistance(hueOf(seeds.accent), brandHue);
    const secondaryGap = hueDistance(hueOf(seeds.secondary), brandHue);

    expect(accentGap, `${hex} accent`).toBeGreaterThan(8);
    expect(secondaryGap, `${hex} secondary`).toBeGreaterThan(accentGap);
    expect(seeds.accent).not.toBe(seeds.secondary);
  });
});

describe('the chart palette is categorical, not a gradient', () => {
  it('produces eight distinct, valid seeds by default', () => {
    for (const hex of HOSTILE_BASES) {
      const charts = deriveSystemColorSeeds(hex)!.charts;
      expect(charts.length, hex).toBe(8);
      expect(new Set(charts).size, `${hex} repeats a chart colour`).toBe(8);
      for (const chart of charts) expect(normalizeHex(chart), hex).toBe(chart);
    }
  });

  it('separates neighbouring series by hue, which an even division of the circle does not', () => {
    // Eight colours at 45° apart put series 1 and 2 uncomfortably close. The golden angle is
    // chosen so no two series in any practical count land near each other.
    const charts = deriveSystemColorSeeds('#381E72')!.charts;
    for (let index = 1; index < charts.length; index += 1) {
      expect(hueDistance(hueOf(charts[index]), hueOf(charts[index - 1])), `series ${index}`).toBeGreaterThan(20);
    }
  });

  it('honours a requested count', () => {
    expect(deriveSystemColorSeeds('#381E72', { chartCount: 3 })!.charts.length).toBe(3);
    expect(deriveSystemColorSeeds('#381E72', { chartCount: 12 })!.charts.length).toBe(12);
    expect(deriveSystemColorSeeds('#381E72', { chartCount: 0 })!.charts.length).toBe(1);
  });
});

describe('a brand with no hue still produces a system', () => {
  it.each(['#000000', '#FFFFFF', '#808080'])('derives %s from the fallback hue, not from noise', (hex) => {
    // At this chroma the hue angle is 8-bit rounding, so inheriting it would build a palette
    // on an accident. The primary keeps its own value; everything derived uses the fallback.
    expect(isAchromaticSeed(hex)).toBe(true);
    const seeds = deriveSystemColorSeeds(hex)!;
    expect(seeds.primary).toBe(hex);
    expect(hueDistance(hueOf(seeds.accent), 270 + 32)).toBeLessThan(QUANTISATION_DEGREES + 2);
    expect(hueDistance(hueOf(seeds.secondary), 270 - 105)).toBeLessThan(QUANTISATION_DEGREES + 2);
  });

  it('does not call a saturated colour achromatic', () => {
    expect(isAchromaticSeed('#2AC0EB')).toBe(false);
    expect(isAchromaticSeed('#381E72')).toBe(false);
  });
});

describe('every generated seed can drive the existing ramp engine', () => {
  it.each(HOSTILE_BASES)('turns each seed from %s into two complete ramps', (hex) => {
    const seeds = deriveSystemColorSeeds(hex)!;
    const every = [
      seeds.neutral, seeds.primary, seeds.danger, seeds.success,
      seeds.warning, seeds.info, seeds.accent, seeds.secondary, ...seeds.charts
    ];

    for (const seed of every) {
      for (const theme of ['light', 'dark'] as const) {
        const ramp = generateColorRamp('color/probe', seed, theme);
        expect(ramp, `${seed} ${theme}`).not.toBeNull();
        expect(ramp!.length).toBe(12);
        // The ramp engine's own contract: the two text steps must stay tellable apart.
        expect(ramp![10].hex, `${seed} ${theme}`).not.toBe(ramp![11].hex);
        for (const step of ramp!) expect(Number.isNaN(step.coords.l), `${seed} ${theme}`).toBe(false);
      }
    }
  });
});

describe('a generated system passes the same gate a hand-built one does', () => {
  // The engine only has to produce seeds; whether those seeds survive the whole pipeline —
  // ramps, semantic aliases, contrast pairs, styles — is a different question, and the only
  // one that decides whether the feature is usable.
  it.each(['#381E72', '#2AC0EB', '#E23744', '#808080', '#FFE600', '#0A1F5C'])(
    'builds a library from %s with no Spec Gate error',
    (hex) => {
      const colors = applyGeneratedSeeds(createInitialSystemColors(), hex, 'balanced')!;
      expect(colors).not.toBeNull();

      const errors = validateVariableSpec(buildSyncedLibrary(sampleLibrary, colors), 'en')
        .filter((check) => check.severity === 'error')
        .map((check) => check.detail);
      expect(errors).toEqual([]);
    }
  );

  it('leaves a role the engine has no seed for exactly as it was', () => {
    const colors = createInitialSystemColors().map((color) =>
      color.id === 'primary' ? color : { ...color, base: '#123456' }
    );
    const applied = applyGeneratedSeeds(colors, '#381E72', 'balanced')!;
    // Every role in the current set is covered, so this asserts the mapping is complete rather
    // than that the fallback works — if a role is ever added without a seed, this says so.
    const untouched = applied.filter((color) => color.base === '#123456').map((color) => color.id);
    expect(untouched).toEqual([]);
  });

  it('refuses to touch the roles when the primary cannot be parsed', () => {
    expect(applyGeneratedSeeds(createInitialSystemColors(), '#zzz', 'balanced')).toBeNull();
  });
});

describe('a strategy moves the derived colours, and only them', () => {
  const STRATEGIES = ['conservative', 'balanced', 'expressive'] as const;
  const chromaOfSeed = (hex: string) => hexToOklch(hex)!.c;

  it.each(HOSTILE_BASES)('leaves the primary of %s untouched at every setting', (hex) => {
    for (const strategy of STRATEGIES) {
      expect(deriveSystemColorSeeds(hex, { strategy })!.primary, strategy).toBe(hex);
    }
  });

  it('orders chroma conservative < balanced < expressive wherever the hue holds still', () => {
    // The whole point of the setting: one dial from a quiet enterprise system to a loud one.
    //
    // Measured on the status colours, whose hue barely moves between settings. Accent and
    // secondary are deliberately excluded: a louder setting also pushes them further from the
    // brand, and at the hue they land on sRGB may hold *less* chroma than at the nearer one —
    // so for a saturated brand, expressive can produce a less saturated accent than
    // conservative. The dial raises what is asked for; the gamut has the last word.
    for (const hex of ['#381E72', '#2AC0EB', '#E23744', '#0A1F5C']) {
      const chroma = STRATEGIES.map((strategy) => {
        const seeds = deriveSystemColorSeeds(hex, { strategy })!;
        return chromaOfSeed(seeds.danger) + chromaOfSeed(seeds.success) + chromaOfSeed(seeds.warning);
      });
      expect(chroma[0], `${hex} conservative vs balanced`).toBeLessThan(chroma[1]);
      expect(chroma[1], `${hex} balanced vs expressive`).toBeLessThan(chroma[2]);
    }
  });

  it('records that a louder accent is a further accent, not always a more saturated one', () => {
    // A saturated red brand: expressive puts the accent 45 degrees away, where sRGB holds less
    // chroma than it does 20 degrees away. This is a consequence of the design, not a bug, and
    // it is pinned so that anyone changing the strategy knobs finds out rather than guesses.
    const brand = '#E23744';
    const near = deriveSystemColorSeeds(brand, { strategy: 'conservative' })!;
    const far = deriveSystemColorSeeds(brand, { strategy: 'expressive' })!;
    const brandHue = hueOf(brand);

    expect(hueDistance(hueOf(far.accent), brandHue)).toBeGreaterThan(hueDistance(hueOf(near.accent), brandHue));
    expect(chromaOfSeed(far.accent)).toBeLessThan(chromaOfSeed(near.accent));
  });

  it('widens the accent and secondary hue distance in the same order', () => {
    const gaps = STRATEGIES.map((strategy) => {
      const seeds = deriveSystemColorSeeds('#381E72', { strategy })!;
      const brand = hueOf(seeds.primary);
      return {
        accent: hueDistance(hueOf(seeds.accent), brand),
        secondary: hueDistance(hueOf(seeds.secondary), brand)
      };
    });
    expect(gaps[0].accent).toBeLessThan(gaps[1].accent);
    expect(gaps[1].accent).toBeLessThan(gaps[2].accent);
    expect(gaps[0].secondary).toBeLessThan(gaps[1].secondary);
    expect(gaps[1].secondary).toBeLessThan(gaps[2].secondary);
  });

  it('holds every status hue in its band at every setting', () => {
    // A louder system is still not allowed a violet danger.
    for (const strategy of STRATEGIES) {
      for (const hex of HOSTILE_BASES) {
        const seeds = deriveSystemColorSeeds(hex, { strategy })!;
        expect(hueDistance(hueOf(seeds.danger), 25), `${hex} ${strategy}`).toBeLessThanOrEqual(14 + QUANTISATION_DEGREES);
        expect(hueDistance(hueOf(seeds.success), 145), `${hex} ${strategy}`).toBeLessThanOrEqual(14 + QUANTISATION_DEGREES);
      }
    }
  });

  it('keeps the golden angle whatever the setting, because it is not a matter of taste', () => {
    // Turning the chart step down would put neighbouring series close together, which is the
    // one thing a categorical palette cannot do. Expressive separates with chroma instead.
    for (const strategy of STRATEGIES) {
      const charts = deriveSystemColorSeeds('#381E72', { strategy })!.charts;
      for (let index = 1; index < charts.length; index += 1) {
        expect(hueDistance(hueOf(charts[index]), hueOf(charts[index - 1])), `${strategy} ${index}`).toBeGreaterThan(20);
      }
    }
  });

  it('falls back to balanced rather than failing on an unknown setting', () => {
    const unknown = deriveSystemColorSeeds('#381E72', { strategy: 'nonsense' as never })!;
    expect(unknown).toEqual(deriveSystemColorSeeds('#381E72', { strategy: 'balanced' }));
  });

  it('builds a library with no Spec Gate error at every setting', () => {
    for (const strategy of STRATEGIES) {
      const colors = applyGeneratedSeeds(createInitialSystemColors(), '#381E72', strategy)!;
      const errors = validateVariableSpec(buildSyncedLibrary(sampleLibrary, colors), 'en')
        .filter((check) => check.severity === 'error')
        .map((check) => check.detail);
      expect(errors, strategy).toEqual([]);
    }
  });
});

describe('roles that mean different things are checked for looking different', () => {
  it('names the collision a red brand causes, and no other', () => {
    // Danger is red because danger is red, and a red brand is red. The two meet, and neither
    // can give way: moving the status hue breaks its meaning, moving the brand is not the
    // algorithm's call. All the tool can do is say so.
    const collisions = findSeedCollisions(deriveSystemColorSeeds('#D92D20')!);
    expect(collisions.map((collision) => collision.roles)).toEqual([['primary', 'danger']]);
    expect(collisions[0].distance).toBeLessThan(SEED_COLLISION_THRESHOLD);
  });

  it('catches the collision that is not the obvious one', () => {
    // A blue brand puts secondary at 159 degrees, which is where success already lives. At
    // 0.006 apart they are the same colour — worse than any primary/danger case, and not the
    // pair anyone thinks to check.
    const collisions = findSeedCollisions(deriveSystemColorSeeds('#0066FF')!);
    expect(collisions.map((collision) => collision.roles)).toEqual([['success', 'secondary']]);
    expect(collisions[0].distance).toBeLessThan(0.01);
  });

  it('stays quiet on brands that have no collision', () => {
    // A warning that fires on most palettes is one people learn to ignore.
    for (const hex of ['#00875A', '#FFE600', '#FFFFFF', '#B4FF00', '#FF2D92']) {
      expect(findSeedCollisions(deriveSystemColorSeeds(hex)!), hex).toEqual([]);
    }
  });

  it('reports the closest pair first, so the worst one is read first', () => {
    const collisions = findSeedCollisions(deriveSystemColorSeeds('#808080')!, 0.12);
    const distances = collisions.map((collision) => collision.distance);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it('measures perceptual distance, not a contrast ratio', () => {
    // Contrast is a luminance ratio: a blue brand's primary and danger measure 1.15:1, which
    // would call them identical, and nobody would confuse them. That is the whole reason this
    // check is in Oklab.
    const seeds = deriveSystemColorSeeds('#0066FF')!;
    const pairs = findSeedCollisions(seeds).map((collision) => collision.roles.join('/'));
    expect(pairs).not.toContain('primary/danger');
  });
});

describe('the gate reports a collision on any library, not only a generated one', () => {
  it('flags the shipped defaults, whose info and secondary brand are the same colour', () => {
    // #89DCEB and #94E2D5 — a cyan and a teal, 0.041 apart. Hand-picked, never measured, and
    // shipped that way until a rule existed to ask.
    const checks = validateVariableSpec(buildSyncedLibrary(sampleLibrary), 'en');
    const distinctness = checks.find((check) => check.title.includes('mean different things'))!;
    expect(distinctness.severity).toBe('warning');
    expect(distinctness.detail).toContain('color/secondary-brand');
  });

  it('passes a palette whose roles are all separated', () => {
    const colors = applyGeneratedSeeds(createInitialSystemColors(), '#00875A', 'balanced')!;
    const checks = validateVariableSpec(buildSyncedLibrary(sampleLibrary, colors), 'en');
    const distinctness = checks.find((check) => check.title.includes('mean different things'))!;
    expect(distinctness.severity).toBe('pass');
  });

  it('warns rather than errors, because a shared hue can be deliberate', () => {
    const colors = applyGeneratedSeeds(createInitialSystemColors(), '#D92D20', 'balanced')!;
    const errors = validateVariableSpec(buildSyncedLibrary(sampleLibrary, colors), 'en')
      .filter((check) => check.severity === 'error');
    expect(errors).toEqual([]);
  });
});
