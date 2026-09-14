import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { createInitialSystemColors } from '../features/variables/ColorRampGenerator';
import { buildSyncedLibrary } from './syncedLibrary';
import { contrastRatio, generateColorRamp } from './colorRamp';
import { validateVariableSpec } from './variableSpecRules';

/** Bases chosen to break a fixed lightness curve: very light, very dark, and achromatic. */
const HOSTILE_BASES = [
  '#2AC0EB', '#FFE600', '#B4FF00', '#F2F2F2', '#141414',
  '#0A1F5C', '#FF2D92', '#808080', '#FFFFFF', '#000000', '#FF7A00',
  // The two gamut corners: a cyan and a magenta sitting at the very edge of what sRGB holds.
  '#00FFFF', '#FF00FF'
];

const THEMES = ['light', 'dark'] as const;

function libraryWithPrimary(hex: string) {
  const colors = createInitialSystemColors().map((role) => (role.id === 'primary' ? { ...role, base: hex } : role));
  return buildSyncedLibrary(sampleLibrary, colors);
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

describe('a ramp stays a scale at both ends', () => {
  /** A base sitting on the end the tail has to travel towards leaves it nowhere to go. */
  const pinned = (baseHex: string, theme: (typeof THEMES)[number]) =>
    theme === 'light' ? baseHex === '#000000' : baseHex === '#FFFFFF';

  it.each(HOSTILE_BASES)('renders twelve distinct steps for %s', (hex) => {
    // Two steps sharing one 8-bit value is not a scale, whichever end they collapse at.
    for (const theme of THEMES) {
      const ramp = generateColorRamp('color/probe', hex, theme)!;
      if (pinned(ramp[8].hex, theme)) continue;
      const rendered = ramp.map((step) => step.hex);
      const duplicates = rendered.filter((value, index) => rendered.indexOf(value) !== index);
      expect(duplicates, `${hex} ${theme}`).toEqual([]);
    }
  });

  it('reports the one case it cannot spread rather than shipping it silently', () => {
    // Pure black typed as the solid fill leaves the light theme's tail zero room. The ramp
    // still generates — what must not happen is the file taking three identical steps with
    // nothing said about it.
    const collapsed = validateVariableSpec(libraryWithPrimary('#000000'), 'en').filter(
      (check) => check.title.includes('room for its steps') && check.severity === 'warning'
    );
    expect(collapsed.length).toBeGreaterThan(0);
    expect(collapsed.some((check) => check.detail.includes('color/primary'))).toBe(true);
  });
});

describe('the shipped neutral seed carries the content roles', () => {
  // The steps SemanticSetupPanel maps content/disabled, content/placeholder,
  // content/secondary and content/primary onto. If the ramp crushes them together, or the
  // mapping points at steps the ramp cannot separate, the roles stop meaning anything.
  const neutral = () => generateColorRamp('color/neutral', '#11111B', 'light')!;
  // Steps 6 and 7 are border steps in both themes, which is exactly what a muted foreground
  // wants: recessive against the page whichever way the theme runs. Steps 11 and 12 are the
  // two foreground steps, so secondary and primary have to stay there to survive dark mode.
  const CONTENT_STEPS = { disabled: 6, placeholder: 7, secondary: 11, primary: 12 };

  it('gives disabled and placeholder text muted values, not body-text contrast', () => {
    const ramp = neutral();
    const page = ramp[0].rgba;
    for (const step of [CONTENT_STEPS.disabled, CONTENT_STEPS.placeholder]) {
      const ratio = contrastRatio(ramp[step - 1].rgba, page);
      expect(ratio, `neutral/${step}`).toBeLessThan(4.5);
      expect(ratio, `neutral/${step}`).toBeGreaterThan(1.6);
    }
  });

  it('ranks the muted roles below the body-copy roles instead of stacking them', () => {
    const ramp = neutral();
    const page = ramp[0].rgba;
    const ladder = [CONTENT_STEPS.disabled, CONTENT_STEPS.placeholder, CONTENT_STEPS.secondary, CONTENT_STEPS.primary]
      .map((step) => contrastRatio(ramp[step - 1].rgba, page));
    // Each muted rung has to clear the one below it outright; the two foreground steps only
    // have to stay ordered, because how far apart they land is a property of the seed.
    expect(ladder[1]).toBeGreaterThan(ladder[0] * 1.2);
    expect(ladder[2]).toBeGreaterThan(ladder[1] * 1.2);
    expect(ladder[3]).toBeGreaterThanOrEqual(ladder[2]);
  });

  it('reports, rather than hides, a seed that leaves the two foreground steps identical', () => {
    // #11111B is ink: put at step 9 it leaves steps 10-12 no room, so `content/secondary` and
    // `content/primary` cannot be told apart. The ramp still generates — the Spec Gate is what
    // makes the trade-off visible, so the call to reseed stays the designer's.
    const warnings = validateVariableSpec(libraryWithPrimary('#2AC0EB'), 'en')
      .filter((check) => check.severity === 'warning' && check.title.includes('room for its steps'))
      .map((check) => check.detail);
    expect(warnings.some((detail) => detail.includes('color/neutral'))).toBe(true);
  });
});
