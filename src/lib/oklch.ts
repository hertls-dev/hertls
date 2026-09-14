import type { RgbaColor } from '../domain/types';

/**
 * OKLCH — the colour space this system reasons in.
 *
 * Every scale, every contrast solve and every gamut decision happens here, and sRGB is only
 * the transport Figma and the browser happen to speak. The reason is perceptual uniformity:
 * in HSL a fixed lightness step means a different amount of visible change at every hue, so
 * a twelve-step ramp built on it has to be hand-corrected per hue. In OKLCH the same step is
 * the same perceived step, which is what lets one curve serve nine colour roles.
 *
 * The three axes:
 *
 *   L  perceived lightness, 0 (black) to 1 (white). Unlike HSL's L, 0.5 really is the middle
 *      grey, and two colours sharing an L read as equally light whatever their hue.
 *   C  chroma — distance from grey. Unbounded in principle; what a display can actually show
 *      depends on L and H, which is why chroma is the axis gamut mapping gives up.
 *   H  hue angle in degrees. Constant under a lightness change, so a ramp holds its identity
 *      from surface to ink. (This is the property HSL famously loses: darkening a blue in HSL
 *      swings it purple.)
 *
 * Values here keep L as 0-1 rather than CSS's percentage; `formatOklch` does the conversion
 * at the boundary.
 */
export interface Oklch {
  l: number;
  c: number;
  h: number;
  /** 0-1. Absent means fully opaque. */
  alpha?: number;
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function srgbToLinear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function linearToSrgb(value: number): number {
  return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
}

/** sRGB -> OKLCH. Matrices are Björn Ottosson's, via linear sRGB and the LMS cone space. */
export function rgbToOklch(color: RgbaColor): Oklch {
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
    h: hue < 0 ? hue + 360 : hue,
    alpha: color.a
  };
}

/**
 * OKLCH -> sRGB, unclamped: channels outside 0-1 are how a caller learns the colour is
 * outside the display's gamut, so they are deliberately left as they fall.
 */
export function oklchToRgb(color: Oklch): RgbaColor {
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
    a: color.alpha ?? 1
  };
}

/** A whisker of tolerance, so a channel landing on 1.0000000004 is not called out of gamut. */
const GAMUT_EPSILON = 1e-6;

export function isInSrgb(color: RgbaColor): boolean {
  const within = (channel: number) => channel >= -GAMUT_EPSILON && channel <= 1 + GAMUT_EPSILON;
  return within(color.r) && within(color.g) && within(color.b);
}

/** No sRGB colour exceeds roughly 0.37 chroma, so the search never needs to look past this. */
const MAX_SEARCH_CHROMA = 0.5;

/**
 * The largest chroma this L and H can hold inside sRGB.
 *
 * The sRGB gamut is a lopsided solid in OKLCH — a yellow at L 0.85 has room for far more
 * chroma than a blue at the same lightness — so there is no constant to compare against and
 * the boundary has to be found. Binary search converges in ~20 steps to a precision far below
 * an 8-bit channel, which is all the answer ever has to survive.
 */
export function maxChromaInSrgb(l: number, h: number): number {
  if (l <= 0 || l >= 1) return 0;
  if (isInSrgb(oklchToRgb({ l, c: MAX_SEARCH_CHROMA, h }))) return MAX_SEARCH_CHROMA;

  let low = 0;
  let high = MAX_SEARCH_CHROMA;
  for (let attempts = 0; attempts < 24; attempts += 1) {
    const mid = (low + high) / 2;
    if (isInSrgb(oklchToRgb({ l, c: mid, h }))) low = mid;
    else high = mid;
  }
  return low;
}

/**
 * Bring a colour inside sRGB by giving up chroma, and nothing else.
 *
 * Lightness and hue are the two axes a token system cannot afford to have drift: a ramp step
 * that silently darkened would break the contrast it was solved for, and one that shifted hue
 * would stop belonging to its scale. Chroma is the axis that can be spent, so it is the only
 * one this touches — the result sits exactly on the gamut boundary for the requested L and H.
 *
 * Naive per-channel clipping, the usual alternative, moves all three axes at once and turns
 * saturated darks muddy; it is used here only to absorb floating-point residue after the
 * search has already done the real work.
 */
export function gamutMapToSrgb(color: Oklch): RgbaColor {
  const direct = oklchToRgb(color);
  if (isInSrgb(direct)) {
    return { r: clamp(direct.r), g: clamp(direct.g), b: clamp(direct.b), a: direct.a };
  }

  const mapped = oklchToRgb({ ...color, c: maxChromaInSrgb(color.l, color.h) });
  return { r: clamp(mapped.r), g: clamp(mapped.g), b: clamp(mapped.b), a: mapped.a };
}

function trim(value: number, digits: number): string {
  return Number(value.toFixed(digits)).toString();
}

/**
 * A CSS Color 4 `oklch()` string. This is the notation the UI shows and the export carries,
 * because it is the one a designer can read a scale off: three numbers whose differences mean
 * what they look like, where six hex digits mean nothing until they are rendered.
 *
 * The precision is chosen, not guessed. Two decimals of L read nicely but are lossy — across
 * a 60k-sample sweep they put 44 colours one 8-bit step off their own hex, and a notation the
 * export carries alongside the hex must not disagree with it. At three decimals of L, five of
 * C and three of H the round trip is exact, and trailing zeros are dropped so the values that
 * are actually round — a neutral's `oklch(20% 0 0)` — stay short.
 */
export function formatOklch(color: Oklch): string {
  const l = `${trim(clamp(color.l) * 100, 3)}%`;
  const c = trim(Math.max(0, color.c), 5);
  const h = trim(((color.h % 360) + 360) % 360, 3);
  const alpha = color.alpha ?? 1;
  return alpha >= 1 ? `oklch(${l} ${c} ${h})` : `oklch(${l} ${c} ${h} / ${trim(alpha, 4)})`;
}

export function rgbaToOklchString(color: RgbaColor): string {
  return formatOklch(rgbToOklch(color));
}

const HUE_TO_DEGREES: Record<string, number> = {
  deg: 1,
  grad: 0.9,
  rad: 180 / Math.PI,
  turn: 360
};

function parseComponent(token: string, percentageBasis: number): number | null {
  if (token === 'none') return 0;
  if (token.endsWith('%')) {
    const value = Number(token.slice(0, -1));
    return Number.isFinite(value) ? (value / 100) * percentageBasis : null;
  }
  const value = Number(token);
  return Number.isFinite(value) ? value : null;
}

function parseHue(token: string): number | null {
  if (token === 'none') return 0;
  const unit = Object.keys(HUE_TO_DEGREES).find((candidate) => token.endsWith(candidate));
  const raw = Number(unit ? token.slice(0, -unit.length) : token);
  if (!Number.isFinite(raw)) return null;
  return raw * (unit ? HUE_TO_DEGREES[unit] : 1);
}

/**
 * Parse `oklch(L C H)` / `oklch(L C H / A)`.
 *
 * L accepts a percentage or the 0-1 number; C accepts a number or a percentage of the 0.4
 * reference chroma CSS defines; H accepts deg, rad, grad, turn or a bare number. `none`
 * is read as zero, which is what it resolves to outside interpolation.
 */
export function parseOklch(input: string): Oklch | null {
  const match = input.trim().toLowerCase().match(/^oklch\(\s*([^)]+?)\s*\)$/);
  if (!match) return null;

  const [coords, alphaPart] = match[1].split('/').map((part) => part.trim());
  const tokens = coords.split(/[\s,]+/).filter(Boolean);
  if (tokens.length !== 3) return null;

  const l = parseComponent(tokens[0], 1);
  // CSS defines 100% chroma as 0.4 for oklch().
  const c = parseComponent(tokens[1], 0.4);
  const h = parseHue(tokens[2]);
  if (l === null || c === null || h === null) return null;

  const alpha = alphaPart === undefined ? 1 : parseComponent(alphaPart, 1);
  if (alpha === null) return null;

  return { l: clamp(l), c: Math.max(0, c), h: ((h % 360) + 360) % 360, alpha: clamp(alpha) };
}

export function normalizeHex(input: string): string | null {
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

export function rgbaToHex(value: RgbaColor): string {
  const toHex = (channel: number) =>
    Math.round(clamp(channel) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(value.r)}${toHex(value.g)}${toHex(value.b)}`;
}

export function hexToRgba(input: string): RgbaColor | null {
  const hex = normalizeHex(input);
  if (!hex) return null;

  return {
    r: parseInt(hex.slice(1, 3), 16) / 255,
    g: parseInt(hex.slice(3, 5), 16) / 255,
    b: parseInt(hex.slice(5, 7), 16) / 255,
    a: 1
  };
}

/**
 * The one entry point for a colour a human typed. Hex and `oklch()` are both accepted, so a
 * designer can seed a scale in the space the scale is built in rather than translating to hex
 * first — and an out-of-gamut `oklch()` is mapped, not rejected, because the intent is legible
 * even when the display cannot reach it.
 */
export function parseColorInput(input: string): RgbaColor | null {
  const oklch = parseOklch(input);
  if (oklch) return gamutMapToSrgb(oklch);
  return hexToRgba(input);
}

/** Whether a typed `oklch()` asked for more chroma than sRGB can render at that L and H. */
export function isOutOfSrgbGamut(color: Oklch): boolean {
  return !isInSrgb(oklchToRgb(color));
}

/**
 * Hex straight to OKLCH and back.
 *
 * The ramp engine works in RGBA because that is what Figma stores, but anything reasoning about
 * colour *relationships* — a hue a step away, a chroma scaled against another — wants the polar
 * form on both ends. Going through RGBA by hand at every call site is how two modules end up
 * disagreeing about what a hex means.
 */
export function hexToOklch(input: string): Oklch | null {
  const rgba = hexToRgba(input);
  return rgba ? rgbToOklch(rgba) : null;
}

export function oklchToHex(color: Oklch): string {
  return rgbaToHex(gamutMapToSrgb(color));
}

/**
 * The same gamut mapping as `gamutMapToSrgb`, but answered in OKLCH.
 *
 * A caller building a palette needs to keep computing — take the fitted colour's chroma as the
 * budget for the next one, say — and handing it sRGB channels would make it convert back and
 * forth to do that. Lightness and hue are returned untouched, because those are the two axes
 * the fit never spends.
 */
export function fitOklchToSrgb(color: Oklch): Oklch {
  if (!isOutOfSrgbGamut(color)) return { ...color, h: wrapHue(color.h) };
  return { ...color, c: maxChromaInSrgb(color.l, color.h), h: wrapHue(color.h) };
}

/** Any angle, expressed as the one in [0, 360) that means the same thing. */
export function wrapHue(hue: number): number {
  if (!Number.isFinite(hue)) return 0;
  return ((hue % 360) + 360) % 360;
}

/**
 * How far apart two hues are, going the short way round: 0-180, never more.
 *
 * Hue is a circle, so plain subtraction says 350 and 10 are 340 apart when they are 20 apart and
 * look nearly identical. Every "is this colour far enough from that one" question in a palette
 * depends on getting this right.
 */
export function hueDistance(a: number, b: number): number {
  const raw = Math.abs(wrapHue(a) - wrapHue(b));
  return raw > 180 ? 360 - raw : raw;
}

/**
 * Nudge one hue towards another by a fraction of the gap, optionally capped.
 *
 * This is how a derived colour can carry a trace of the brand without losing its own meaning: a
 * danger red pulled 8% of the way towards a violet primary still reads as red, where one placed
 * at a fixed offset from the primary does not read as anything in particular. Travel is along
 * the short way round, so a target across the 0/360 seam pulls the near way rather than the long
 * way back through the whole wheel.
 */
export function moveHueToward(sourceHue: number, targetHue: number, amount: number, maxDelta = 360): number {
  const source = wrapHue(sourceHue);
  const target = wrapHue(targetHue);

  let delta = target - source;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;

  const travelled = delta * clamp(amount, 0, 1);
  const capped = Math.sign(travelled) * Math.min(Math.abs(travelled), Math.abs(maxDelta));
  return wrapHue(source + capped);
}

/**
 * Perceptual distance between two colours, in Oklab.
 *
 * The right question for "can someone tell these two apart", and not the one WCAG contrast
 * answers: contrast is a luminance ratio, so it calls a blue and a red of similar lightness
 * indistinguishable at 1.15:1 when nobody would confuse them. Oklab distance measures the
 * whole difference — lightness, chroma and hue together — which is what perceptual uniformity
 * buys.
 *
 * Roughly: 0.02 is the threshold of noticing at all, and two colours meant to carry different
 * meanings in a UI want considerably more than that.
 */
export function oklabDistance(a: Oklch, b: Oklch): number {
  const toLab = (color: Oklch) => [
    color.l,
    color.c * Math.cos((color.h * Math.PI) / 180),
    color.c * Math.sin((color.h * Math.PI) / 180)
  ];
  const [al, aa, ab] = toLab(a);
  const [bl, ba, bb] = toLab(b);
  return Math.hypot(al - bl, aa - ba, ab - bb);
}
