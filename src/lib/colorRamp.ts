import type { RgbaColor } from '../domain/types';

export interface ColorRampStep {
  step: number;
  name: string;
  hex: string;
  rgba: RgbaColor;
  cssVariable: string;
  responsibility: string;
  isBase: boolean;
}

interface OklchColor {
  l: number;
  c: number;
  h: number;
}

/**
 * The step a generated ramp treats as its base: the one whose value is the hex a designer
 * typed, so it is also the step `deriveSystemColors` reads back. Single source of truth —
 * moving the base means changing it here and nowhere else.
 */
export const BASE_RAMP_STEP = 9;

const STEP_RESPONSIBILITIES = [
  'page surface',
  'subtle surface',
  'component default background',
  'component hover background',
  'component pressed background',
  'subtle border',
  'default border',
  'hover border',
  'solid fill default',
  'solid fill hover',
  'low contrast foreground',
  'high contrast foreground'
];

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return `#${clean
      .split('')
      .map((char) => char + char)
      .join('')
      .toUpperCase()}`;
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) return `#${clean.toUpperCase()}`;
  return null;
}

function srgbToLinear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(value: number): number {
  return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
}

function rgbToOklch(color: RgbaColor): OklchColor {
  const r = srgbToLinear(color.r);
  const g = srgbToLinear(color.g);
  const b = srgbToLinear(color.b);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const oklabL = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bAxis = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = (Math.atan2(bAxis, a) * 180) / Math.PI;

  return {
    l: oklabL,
    c: Math.sqrt(a * a + bAxis * bAxis),
    h: hue < 0 ? hue + 360 : hue
  };
}

function oklchToRgb(color: OklchColor): RgbaColor {
  const hue = (color.h * Math.PI) / 180;
  const a = color.c * Math.cos(hue);
  const bAxis = color.c * Math.sin(hue);

  const lPrime = color.l + 0.3963377774 * a + 0.2158037573 * bAxis;
  const mPrime = color.l - 0.1055613458 * a - 0.0638541728 * bAxis;
  const sPrime = color.l - 0.0894841775 * a - 1.291485548 * bAxis;

  const l = lPrime ** 3;
  const m = mPrime ** 3;
  const s = sPrime ** 3;

  return {
    r: linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: 1
  };
}

function isInSrgb(color: RgbaColor): boolean {
  return color.r >= 0 && color.r <= 1 && color.g >= 0 && color.g <= 1 && color.b >= 0 && color.b <= 1;
}

function oklchToDisplayRgb(color: OklchColor): RgbaColor {
  let next = { ...color };
  for (let attempts = 0; attempts < 24; attempts += 1) {
    const rgb = oklchToRgb(next);
    if (isInSrgb(rgb)) return rgb;
    next = { ...next, c: next.c * 0.92 };
  }

  const clipped = oklchToRgb(next);
  return {
    r: clamp(clipped.r),
    g: clamp(clipped.g),
    b: clamp(clipped.b),
    a: 1
  };
}

function rgbaToHex(value: RgbaColor): string {
  const toHex = (channel: number) =>
    Math.round(clamp(channel) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(value.r)}${toHex(value.g)}${toHex(value.b)}`;
}

function hexToRgba(input: string): RgbaColor | null {
  const hex = normalizeHex(input);
  if (!hex) return null;

  return {
    r: parseInt(hex.slice(1, 3), 16) / 255,
    g: parseInt(hex.slice(3, 5), 16) / 255,
    b: parseInt(hex.slice(5, 7), 16) / 255,
    a: 1
  };
}

export type RampTheme = 'light' | 'dark';

/**
 * Step semantics are identical in both themes — 9 is always the solid fill, 11 always the
 * low-contrast text, 12 always the high-contrast text. What changes is the lightness
 * progression: the light scale climbs down from a near-white page surface, the dark scale
 * climbs up from a near-black one. Picking a different *step* per theme, which is what the
 * previous model did, is what made every pair a manual judgement call.
 */
/** Room the curve keeps on either side of the base, so step 9 stays a step of its own. */
const MIN_BASE_GAP = 0.035;

/** The smallest lightness gap that still renders as two steps rather than one colour. */
const MIN_STEP_GAP = 0.022;

/**
 * Where the curve wants steps 1-8, before the base is taken into account. Steps 1-7 are the
 * surfaces and borders; step 8 is the last stop before the solid fill, so it is interpolated
 * towards the base rather than pinned a fixed distance from it. A fixed offset collapses the
 * moment the base is dark — that is what put a near-black on `content/disabled`, whose step
 * this is.
 */
function naturalSurfaceTargets(baseLightness: number, theme: RampTheme): number[] {
  const stops =
    theme === 'light' ? [0.992, 0.972, 0.945, 0.905, 0.85, 0.78, 0.7] : [0.175, 0.21, 0.25, 0.29, 0.33, 0.38, 0.44];
  const lastBorder = stops[stops.length - 1];
  return [...stops, baseLightness + (lastBorder - baseLightness) * 0.45];
}

/** Where the curve wants steps 10-12: the interaction fill and the two text steps. */
function naturalTailTargets(baseLightness: number, theme: RampTheme): number[] {
  return theme === 'light'
    ? [baseLightness - 0.12, baseLightness - 0.3, baseLightness - 0.48]
    : [baseLightness + 0.07, 0.76, 0.94];
}

/**
 * Fit a run of steps into the room the base actually leaves them.
 *
 * The previous model clamped, which silently stacked every out-of-range step onto the same
 * value: a near-black base made steps 10, 11 and 12 one colour in the light theme and steps
 * 1-8 one colour in the dark one, and a near-white base did the same to steps 6, 7 and 8.
 * Rescaling keeps the curve's shape wherever there is room for it and degrades to an even
 * spread where there is not, so a scale stays a scale for any base a designer types.
 */
function fitIntoBand(targets: number[], low: number, high: number): number[] {
  const span = high - low;
  if (span <= 0) return targets.map(() => clamp(low, 0.02, 0.995));

  const descending = targets[0] > targets[targets.length - 1];
  const min = Math.min(...targets);
  const max = Math.max(...targets);
  // Only room, never spacing, decides whether the curve is rescaled: the surface steps are
  // deliberately close together, and rescaling on their account would drag the border steps
  // down with them.
  if (min >= low && max <= high) return targets;

  const rescaled =
    max === min
      ? targets.map((_, index) => low + (span * index) / Math.max(1, targets.length - 1))
      : targets.map((value) => low + ((value - min) / (max - min)) * span);

  const tight = rescaled.some((value, index) => index > 0 && Math.abs(value - rescaled[index - 1]) < MIN_STEP_GAP);
  if (!tight) return rescaled;

  // Nothing of the curve's shape survives a band this narrow, so spend the band evenly.
  const gap = span / Math.max(1, targets.length - 1);
  return targets.map((_, index) => (descending ? high - gap * index : low + gap * index));
}

/** The full twelve-step lightness curve, with the base occupying step 9 exactly as typed. */
function buildLightnessCurve(baseLightness: number, theme: RampTheme): number[] {
  const surfaceTargets = naturalSurfaceTargets(baseLightness, theme);
  const tailTargets = naturalTailTargets(baseLightness, theme);

  // The base is one step, not a wall. Where it sits inside the run the curve wants — an ink
  // neutral typed into a dark theme, a near-white typed into a light one — the band widens to
  // let the run keep its spread, and step 9 simply lands among its neighbours rather than
  // above them. Squeezing eight surfaces into the sliver left beside the base is what turned
  // dark-mode neutral into a single colour.
  const surfaces = fitIntoBand(
    surfaceTargets,
    theme === 'light' ? Math.min(baseLightness + MIN_BASE_GAP, Math.min(...surfaceTargets)) : 0.08,
    theme === 'light' ? 0.995 : Math.max(baseLightness - MIN_BASE_GAP, Math.max(...surfaceTargets))
  );
  // With a light base both the step before the solid fill and the step after it travel the
  // same way, so the tail has to clear step 8 as well as the base — otherwise a near-white
  // seed lands `border/strong` and `action/primary/hover` on one colour.
  const lastSurface = surfaces[surfaces.length - 1];
  const tail = fitIntoBand(
    tailTargets,
    theme === 'light'
      ? 0.02
      : Math.max(lastSurface + MIN_STEP_GAP, Math.min(baseLightness + MIN_BASE_GAP, Math.min(...tailTargets))),
    theme === 'light'
      ? Math.min(lastSurface - MIN_STEP_GAP, Math.max(baseLightness - MIN_BASE_GAP, Math.max(...tailTargets)))
      : 0.98
  );

  return [...surfaces, baseLightness, ...tail];
}

function getTargetChroma(baseChroma: number, step: number, theme: RampTheme): number {
  if (step === 9) return baseChroma;

  if (theme === 'light') {
    if (step < 9) {
      const chromaScale = [0.025, 0.06, 0.12, 0.22, 0.36, 0.52, 0.72, 0.9];
      return baseChroma * chromaScale[step - 1];
    }
    const chromaScale = [0.78, 0.58, 0.36];
    return baseChroma * chromaScale[step - 10];
  }

  if (step < 9) {
    const chromaScale = [0.09, 0.15, 0.23, 0.31, 0.39, 0.48, 0.6, 0.8];
    return baseChroma * chromaScale[step - 1];
  }

  const chromaScale = [0.95, 0.62, 0.34];
  return baseChroma * chromaScale[step - 10];
}

function toPathSegment(input: string): string {
  const slug = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug;
}

function toPrimitiveColorPath(input: string): string {
  const segments = input
    .trim()
    .toLowerCase()
    .split('/')
    .map(toPathSegment)
    .filter(Boolean);

  if (segments[0] === 'color') return segments.length > 1 ? segments.join('/') : 'color/brand';
  return `color/${segments.join('/') || 'brand'}`;
}

/**
 * Steps 11 and 12 are the text steps, and the fixed curve places them relative to the base
 * lightness. That works until the base itself is light: a yellow at L 0.94 minus 0.3 is still
 * far too light to carry body text. These two steps are therefore treated as contrast floors
 * rather than curve positions — the curve's value is kept whenever it already clears the
 * target, and solved for only when it does not.
 *
 * The reference surface is the ramp's own step 3, the component background — the deepest
 * surface a text step actually lands on (selection text sits on step 3, status text on step
 * 3). Clearing step 3 subsumes the page surface at step 1, which is always lighter.
 */
const TEXT_STEP_TARGETS: Record<number, number> = { 11: 4.8, 12: 7.5 };

/** Step 12 has to stay visibly stronger than step 11 even when both end up clamped. */
const MIN_TEXT_STEP_GAP = 0.04;

function solveLightnessForContrast(
  base: OklchColor,
  surface: RgbaColor,
  target: number,
  theme: RampTheme,
  limit: number
): RgbaColor | null {
  // Light themes darken the text step to gain contrast; dark themes lighten it.
  let lo = theme === 'light' ? 0 : limit;
  let hi = theme === 'light' ? limit : 1;
  let best: RgbaColor | null = null;

  for (let attempts = 0; attempts < 40; attempts += 1) {
    const mid = (lo + hi) / 2;
    const candidate = oklchToDisplayRgb({ l: mid, c: base.c, h: base.h });
    if (contrastRatio(candidate, surface) >= target) {
      best = candidate;
      if (theme === 'light') lo = mid;
      else hi = mid;
    } else if (theme === 'light') {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return best;
}

export function generateColorRamp(nameInput: string, baseHex: string, theme: RampTheme = 'light'): ColorRampStep[] | null {
  const baseRgba = hexToRgba(baseHex);
  if (!baseRgba) return null;

  const colorPath = toPrimitiveColorPath(nameInput);
  const baseOklch = rgbToOklch(baseRgba);

  const lightnessCurve = buildLightnessCurve(baseOklch.l, theme);
  const values = Array.from({ length: 12 }, (_, index) => {
    const step = index + 1;
    if (step === 9) return baseRgba;
    return oklchToDisplayRgb({
      l: lightnessCurve[index],
      c: getTargetChroma(baseOklch.c, step, theme),
      h: baseOklch.h
    });
  });

  const surface = values[2];
  let previousLimit = theme === 'light' ? 1 : 0;
  for (const step of [11, 12]) {
    const index = step - 1;
    const target = TEXT_STEP_TARGETS[step];

    if (contrastRatio(values[index], surface) < target) {
      const solved = solveLightnessForContrast(baseOklch, surface, target, theme, previousLimit);
      if (solved) values[index] = solved;
    }

    previousLimit = rgbToOklch(values[index]).l;
    previousLimit = theme === 'light' ? previousLimit - MIN_TEXT_STEP_GAP : previousLimit + MIN_TEXT_STEP_GAP;
  }

  // Separation has to hold even when neither step needed solving: an extreme base can drive
  // both to the same clamped end of the scale, and two steps with one value is not a scale.
  const eleven = rgbToOklch(values[10]).l;
  const twelve = rgbToOklch(values[11]).l;
  const separated = theme === 'light' ? twelve <= eleven - MIN_TEXT_STEP_GAP : twelve >= eleven + MIN_TEXT_STEP_GAP;
  if (!separated) {
    const pushed = clamp(theme === 'light' ? eleven - MIN_TEXT_STEP_GAP : eleven + MIN_TEXT_STEP_GAP, 0.02, 0.98);
    const candidate = oklchToDisplayRgb({ l: pushed, c: baseOklch.c, h: baseOklch.h });
    // Judge the rendered colour, not the intended lightness: at the ends of the scale a push
    // is absorbed by sRGB clamping and the two steps still land on the same 8-bit value.
    const moved = rgbaToHex(candidate) !== rgbaToHex(values[10]);

    if (moved) {
      values[11] = candidate;
    } else {
      // Step 12 is already pinned at the end of the scale, so pull step 11 back instead —
      // it has the looser target and can afford to give up the room.
      const pulled = clamp(theme === 'light' ? twelve + MIN_TEXT_STEP_GAP : twelve - MIN_TEXT_STEP_GAP, 0.02, 0.98);
      const relaxed = oklchToDisplayRgb({ l: pulled, c: baseOklch.c, h: baseOklch.h });
      if (contrastRatio(relaxed, surface) >= TEXT_STEP_TARGETS[11]) values[10] = relaxed;
    }
  }

  return values.map((rgba, index) => {
    const step = index + 1;
    const variableName = `${colorPath}/${step}`;
    return {
      step,
      name: variableName,
      hex: rgbaToHex(rgba),
      rgba,
      cssVariable: `var(--${variableName.replace(/\//g, '-')})`,
      responsibility: STEP_RESPONSIBILITIES[index],
      isBase: step === BASE_RAMP_STEP
    };
  });
}

function relativeLuminance(color: RgbaColor): number {
  return 0.2126 * srgbToLinear(color.r) + 0.7152 * srgbToLinear(color.g) + 0.0722 * srgbToLinear(color.b);
}

/** WCAG 2 contrast ratio. Used both to pick on-colours and to gate the generated scales. */
export function contrastRatio(a: RgbaColor, b: RgbaColor): number {
  const [brighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (brighter + 0.05) / (darker + 0.05);
}

export interface OnColorChoice {
  name: string;
  rgba: RgbaColor;
  hex: string;
  cssVariable: string;
  /** Which candidate won, and by how much, so the choice is inspectable rather than assumed. */
  against: 'white' | 'ink';
  ratio: number;
}

/**
 * Whether the solid fill takes white or near-black text is a property of the hue, not a
 * constant: step 9 of a cyan cannot carry white text, step 9 of a deep blue must. Measuring
 * it here is what stops `action/primary/fg` from being hardcoded to near-white for every hue.
 */
export function pickOnColor(nameInput: string, ramp: ColorRampStep[]): OnColorChoice {
  const solid = ramp[BASE_RAMP_STEP - 1].rgba;
  const white: RgbaColor = { r: 1, g: 1, b: 1, a: 1 };
  const ink = ramp[ramp.length - 1].rgba;

  const whiteRatio = contrastRatio(solid, white);
  const inkRatio = contrastRatio(solid, ink);
  const useWhite = whiteRatio >= inkRatio;

  const variableName = `${toPrimitiveColorPath(nameInput)}/on-${BASE_RAMP_STEP}`;
  return {
    name: variableName,
    rgba: useWhite ? white : ink,
    hex: rgbaToHex(useWhite ? white : ink),
    cssVariable: `var(--${variableName.replace(/\//g, '-')})`,
    against: useWhite ? 'white' : 'ink',
    ratio: Number(Math.max(whiteRatio, inkRatio).toFixed(2))
  };
}

export interface AlphaRampStep {
  step: number;
  name: string;
  rgba: RgbaColor;
  cssVariable: string;
  responsibility: string;
}

/**
 * Shadows and scrims need a colour that lets the surface below show through, which an opaque
 * ramp can never provide. The hue stays the light scale's near-black in both themes — a shadow
 * is never light — while dark mode leans on a heavier alpha to stay visible.
 */
const ALPHA_STEPS: Array<[light: number, dark: number, responsibility: string]> = [
  [0.04, 0.1, 'hairline shadow and lowest wash'],
  [0.08, 0.16, 'raised surface shadow'],
  [0.12, 0.24, 'sticky surface shadow'],
  [0.16, 0.32, 'overlay shadow'],
  [0.24, 0.44, 'modal shadow'],
  [0.4, 0.64, 'scrim over page content']
];

export function generateAlphaRamp(nameInput: string, source: RgbaColor, theme: RampTheme = 'light'): AlphaRampStep[] {
  const name = nameInput.trim().replace(/\/+$/, '');
  return ALPHA_STEPS.map(([lightAlpha, darkAlpha, responsibility], index) => {
    const alpha = theme === 'dark' ? darkAlpha : lightAlpha;
    const step = index + 1;
    const stepName = `${name}/${step}`;
    return {
      step,
      name: stepName,
      rgba: { r: source.r, g: source.g, b: source.b, a: alpha },
      cssVariable: `var(--${stepName.replace(/\//g, '-')})`,
      responsibility
    };
  });
}
