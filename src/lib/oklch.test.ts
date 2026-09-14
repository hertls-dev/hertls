import { describe, expect, it } from 'vitest';
import {
  formatOklch,
  gamutMapToSrgb,
  hexToRgba,
  isInSrgb,
  isOutOfSrgbGamut,
  maxChromaInSrgb,
  oklchToRgb,
  parseColorInput,
  parseOklch,
  rgbaToHex,
  rgbToOklch
} from './oklch';
import { generateColorRamp } from './colorRamp';

/** Perceptual distance in Oklab — the units OKLCH's own just-noticeable difference is quoted in. */
function oklabDistance(a: { l: number; c: number; h: number }, b: { l: number; c: number; h: number }): number {
  const toLab = (o: { l: number; c: number; h: number }) => [o.l, o.c * Math.cos((o.h * Math.PI) / 180), o.c * Math.sin((o.h * Math.PI) / 180)];
  const [al, aa, ab] = toLab(a);
  const [bl, ba, bb] = toLab(b);
  return Math.hypot(al - bl, aa - ba, ab - bb);
}

const PROBES = ['#2AC0EB', '#FFE600', '#B4FF00', '#F2F2F2', '#141414', '#0A1F5C', '#FF2D92', '#808080', '#FFFFFF', '#000000'];

describe('sRGB and OKLCH describe the same colour', () => {
  it.each(PROBES)('survives a round trip for %s', (hex) => {
    expect(rgbaToHex(oklchToRgb(rgbToOklch(hexToRgba(hex)!)))).toBe(hex);
  });

  it('places the achromatic colours on the lightness axis alone', () => {
    for (const hex of ['#000000', '#808080', '#FFFFFF']) {
      expect(rgbToOklch(hexToRgba(hex)!).c).toBeLessThan(1e-6);
    }
  });

  it('holds hue constant while lightness moves, which is the property HSL loses', () => {
    // A blue darkened in HSL swings towards purple. Here the hue is an input, so the only
    // thing that can move it is gamut mapping, which the mid-scale never triggers.
    const blue = rgbToOklch(hexToRgba('#3B82F6')!);
    for (const l of [0.3, 0.5, 0.7, 0.9]) {
      const measured = rgbToOklch(gamutMapToSrgb({ ...blue, l }));
      expect(Math.abs(measured.h - blue.h), `L ${l}`).toBeLessThan(1.5);
    }
  });
});

describe('gamut mapping spends chroma and nothing else', () => {
  const UNREACHABLE = [
    { l: 0.5, c: 0.4, h: 150 },
    { l: 0.75, c: 0.35, h: 260 },
    { l: 0.3, c: 0.3, h: 30 },
    { l: 0.9, c: 0.25, h: 330 }
  ];

  it.each(UNREACHABLE)('lands $l/$c/$h inside sRGB', (color) => {
    expect(isOutOfSrgbGamut(color)).toBe(true);
    expect(isInSrgb(gamutMapToSrgb(color))).toBe(true);
  });

  it.each(UNREACHABLE)('keeps the lightness and hue of $l/$c/$h', (color) => {
    const measured = rgbToOklch(gamutMapToSrgb(color));
    // An 8-bit round trip is the floor on how exact this can be; drift beyond it would mean
    // a ramp step quietly changing the contrast it was solved for.
    expect(Math.abs(measured.l - color.l)).toBeLessThan(0.01);
    expect(Math.abs(measured.h - color.h)).toBeLessThan(1);
    expect(measured.c).toBeLessThan(color.c);
  });

  it('leaves a colour that already fits exactly where it was', () => {
    const inGamut = rgbToOklch(hexToRgba('#2AC0EB')!);
    expect(rgbaToHex(gamutMapToSrgb(inGamut))).toBe('#2AC0EB');
  });

  it('finds a boundary that is the boundary, not near it', () => {
    for (const [l, h] of [[0.5, 150], [0.75, 260], [0.62, 29]] as const) {
      const max = maxChromaInSrgb(l, h);
      expect(isInSrgb(oklchToRgb({ l, c: max, h })), `${l}/${h} at the boundary`).toBe(true);
      expect(isInSrgb(oklchToRgb({ l, c: max + 0.002, h })), `${l}/${h} past it`).toBe(false);
    }
  });

  it('reports no chroma at the two ends, where there is none to have', () => {
    expect(maxChromaInSrgb(0, 200)).toBe(0);
    expect(maxChromaInSrgb(1, 200)).toBe(0);
  });
});

describe('oklch() notation', () => {
  it('formats as CSS Color 4 writes it', () => {
    expect(formatOklch({ l: 0.7234, c: 0.1521, h: 231.62 })).toBe('oklch(72.34% 0.1521 231.62)');
    expect(formatOklch(rgbToOklch(hexToRgba('#2AC0EB')!))).toBe('oklch(75.207% 0.13171 223.017)');
  });

  it('carries alpha only when there is any to carry', () => {
    expect(formatOklch({ l: 0.2, c: 0, h: 0, alpha: 1 })).toBe('oklch(20% 0 0)');
    expect(formatOklch({ l: 0.2, c: 0, h: 0, alpha: 0.24 })).toBe('oklch(20% 0 0 / 0.24)');
  });

  it('parses back what it wrote', () => {
    const source = { l: 0.7234, c: 0.1521, h: 231.62 };
    const parsed = parseOklch(formatOklch(source))!;
    expect(parsed.l).toBeCloseTo(source.l, 4);
    expect(parsed.c).toBeCloseTo(source.c, 4);
    expect(parsed.h).toBeCloseTo(source.h, 2);
  });

  it('accepts the forms a designer may paste', () => {
    const expected = { l: 0.72, c: 0.15, h: 232 };
    for (const input of [
      'oklch(72% 0.15 232)',
      'oklch(0.72 0.15 232)',
      'OKLCH( 72%  0.15  232deg )',
      'oklch(72% 37.5% 232)'
    ]) {
      const parsed = parseOklch(input);
      expect(parsed, input).not.toBeNull();
      expect(parsed!.l, input).toBeCloseTo(expected.l, 3);
      expect(parsed!.c, input).toBeCloseTo(expected.c, 3);
      expect(parsed!.h, input).toBeCloseTo(expected.h, 3);
    }
  });

  it('normalises hue units and wrap-around to one angle', () => {
    expect(parseOklch('oklch(50% 0.1 0.5turn)')!.h).toBeCloseTo(180, 4);
    expect(parseOklch('oklch(50% 0.1 -30)')!.h).toBeCloseTo(330, 4);
    expect(parseOklch('oklch(50% 0.1 390)')!.h).toBeCloseTo(30, 4);
  });

  it('reads none as the zero it resolves to', () => {
    expect(parseOklch('oklch(none none none)')).toEqual({ l: 0, c: 0, h: 0, alpha: 1 });
  });

  it('rejects what is not an oklch() colour', () => {
    for (const input of ['#2AC0EB', 'oklch(50% 0.1)', 'oklch(50% 0.1 20 30)', 'rgb(1 2 3)', 'oklch(a b c)', '']) {
      expect(parseOklch(input), input).toBeNull();
    }
  });
});

describe('a seed is accepted in either notation', () => {
  it('lands hex and its own oklch() on the same colour', () => {
    for (const hex of PROBES) {
      const asOklch = formatOklch(rgbToOklch(hexToRgba(hex)!));
      // Exact, not approximate: the notation is carried in the export beside the hex, so a
      // notation that rounded to a different colour would make the two disagree.
      expect(rgbaToHex(parseColorInput(asOklch)!), `${hex} via ${asOklch}`).toBe(hex);
    }
  });

  it('maps an unreachable seed instead of refusing it', () => {
    const mapped = parseColorInput('oklch(75% 0.35 260)');
    expect(mapped).not.toBeNull();
    expect(isInSrgb(mapped!)).toBe(true);
  });

  it('still rejects a string that is neither', () => {
    expect(parseColorInput('#zzz')).toBeNull();
    expect(parseColorInput('cornflowerblue')).toBeNull();
  });

  it('builds the same ramp from a hex seed and its oklch() equivalent', () => {
    const fromHex = generateColorRamp('color/primary', '#2AC0EB', 'light')!;
    const seed = formatOklch(rgbToOklch(hexToRgba('#2AC0EB')!));
    const fromOklch = generateColorRamp('color/primary', seed, 'light')!;
    expect(fromOklch.map((step) => step.hex)).toEqual(fromHex.map((step) => step.hex));
  });
});

describe('every ramp step reports where it sits', () => {
  it('describes the colour that actually shipped, not the one requested', () => {
    const ramp = generateColorRamp('color/primary', '#2AC0EB', 'light')!;
    for (const step of ramp) {
      // The step's own value is the float Figma stores, so that is what the readout describes
      // and what it has to agree with exactly.
      expect(step.oklch, step.name).toBe(formatOklch(rgbToOklch(step.rgba)));
      expect(step.coords, step.name).toEqual({
        l: rgbToOklch(step.rgba).l,
        c: rgbToOklch(step.rgba).c,
        h: rgbToOklch(step.rgba).h
      });
      // And the hex the same step renders to has to read back as the same colour. Measured as
      // an Oklab distance rather than per-axis: near the lightness axis a hundredth of chroma
      // lost to 8-bit rounding swings the hue angle by degrees without moving the colour at
      // all, so comparing hues would fail the surfaces for something nobody can see.
      expect(oklabDistance(rgbToOklch(hexToRgba(step.hex)!), step.coords), step.name).toBeLessThan(0.003);
    }
  });

  it('climbs in lightness monotonically, which is what makes it a scale', () => {
    // Step 9 is the seed and step 10 its interaction pair; the curve either side of them is
    // what a designer reads as the scale, so that is what has to be ordered.
    const light = generateColorRamp('color/neutral', '#11111B', 'light')!;
    const surfaces = light.slice(0, 9).map((step) => step.coords.l);
    expect(surfaces).toEqual([...surfaces].sort((a, b) => b - a));

    const dark = generateColorRamp('color/neutral', '#89B4FA', 'dark')!;
    const darkSurfaces = dark.slice(0, 8).map((step) => step.coords.l);
    expect(darkSurfaces).toEqual([...darkSurfaces].sort((a, b) => a - b));
  });
});
