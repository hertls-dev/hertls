import {
  clamp,
  fitOklchToSrgb,
  hexToOklch,
  hueDistance,
  oklabDistance,
  normalizeHex,
  type Oklch,
  oklchToHex,
  moveHueToward,
  wrapHue
} from './oklch';

/**
 * One brand colour in, a whole system of seeds out.
 *
 * The generator used to ask for nine hexes. Most teams have one — the brand colour — and pick
 * the other eight by eye, which is where a palette starts to look assembled rather than
 * designed: a red that clashes with the brand, a neutral that is a flat grey next to a warm
 * primary, eight chart colours that are really four.
 *
 * This derives the other eight from the one. What it is *not* is a claim that colour can be
 * fully automated: the numbers below are a Hertls heuristic, not anything OKLCH itself implies,
 * and every generated seed stays editable afterwards.
 *
 * Two rules hold whatever else changes:
 *
 *   The primary is never touched. It goes out exactly as it came in, because it is the one
 *   colour the designer actually decided and "improving" it would be the algorithm overruling
 *   a brand.
 *
 *   Semantics beat harmony. A danger colour is red because danger is red, not because red sat
 *   at a pleasing angle from the brand. The brand is allowed to tint it, and that is all.
 */

export type ColorGenerationStrategy = 'conservative' | 'balanced' | 'expressive';

export interface SystemSeedOptions {
  strategy?: ColorGenerationStrategy;
  chartCount?: number;
}

export interface GeneratedSystemSeeds {
  neutral: string;
  primary: string;
  danger: string;
  success: string;
  warning: string;
  info: string;
  accent: string;
  secondary: string;
  charts: string[];
}

interface StrategyParams {
  /** How much of the brand's chroma the neutral carries. */
  neutralTint: number;
  /** How far the accent sits from the brand, in degrees. */
  accentHueDelta: number;
  /** How far the secondary sits from the brand. Negative runs the other way round the wheel. */
  secondaryHueDelta: number;
  /** How far a status hue is pulled towards the brand, as a fraction of the gap. */
  statusHarmony: number;
  /** The cap on that pull, so a status colour keeps its meaning whatever the brand is. */
  maxStatusHueShift: number;
  /** A multiplier on every derived chroma. This is the knob that makes a system loud or quiet. */
  chromaScale: number;
  chartHueStep: number;
  chartCount: number;
}

/**
 * The three strategies are one knob table at three settings.
 *
 * `balanced` is the plan's, number for number. The other two follow the directions it gives in
 * prose — conservative wants a weaker neutral tint, a nearer accent, lower chroma and a more
 * restrained secondary; expressive wants the opposite — with values chosen here rather than
 * specified there. They are a starting point to tune against, not a measured result.
 *
 * `chartHueStep` is the same in all three on purpose. The golden angle is a property of the
 * circle, not a matter of taste: turning it down would put neighbouring series close together,
 * which is the one thing a categorical palette cannot do. Expressive separates its series with
 * chroma instead.
 */
const STRATEGIES: Record<ColorGenerationStrategy, StrategyParams> = {
  conservative: {
    neutralTint: 0.05,
    accentHueDelta: 20,
    secondaryHueDelta: -80,
    statusHarmony: 0.05,
    maxStatusHueShift: 6,
    chromaScale: 0.85,
    chartHueStep: 137.508,
    chartCount: 8
  },
  balanced: {
    neutralTint: 0.08,
    accentHueDelta: 32,
    secondaryHueDelta: -105,
    statusHarmony: 0.08,
    maxStatusHueShift: 10,
    chromaScale: 1,
    chartHueStep: 137.508,
    chartCount: 8
  },
  expressive: {
    neutralTint: 0.12,
    accentHueDelta: 45,
    secondaryHueDelta: -140,
    statusHarmony: 0.12,
    maxStatusHueShift: 14,
    chromaScale: 1.15,
    chartHueStep: 137.508,
    chartCount: 8
  }
};

/**
 * Where the status colours live, before the brand gets any say. These are conventions, not
 * measurements: red for danger, green for success, amber for warning.
 */
const STATUS_HUES = { danger: 25, success: 145, warning: 85 } as const;

/**
 * Info gets two candidates and takes whichever sits further from the brand. A blue product
 * whose info colour is also blue has an info state nobody can see as a state.
 */
const INFO_HUES = [195, 250];

/**
 * Below this chroma a colour has no hue worth inheriting — the angle is numerical noise left
 * over from 8-bit rounding, so a grey brand would otherwise derive its whole palette from an
 * accident. Derived colours fall back to a violet; the primary itself keeps its own value.
 */
const ACHROMATIC_CHROMA = 0.01;
const DEFAULT_BRAND_HUE = 270;

/** Lightness offsets that keep eight chart colours from reading as one weight. */
const CHART_LIGHTNESS_OFFSETS = [0, 0.05, -0.04, 0.08, 0.02, 0.06, -0.02, 0.04];

const STATUS_CHROMA_WEIGHT = { danger: 1.05, success: 0.9, warning: 0.75, info: 0.9 } as const;

/** Every derived colour ends here: fitted to sRGB, then written as the hex a ramp is seeded with. */
function toSeedHex(color: Oklch): string {
  return oklchToHex(fitOklchToSrgb(color));
}

export function deriveSystemColorSeeds(
  primaryHex: string,
  options: SystemSeedOptions = {}
): GeneratedSystemSeeds | null {
  const normalized = normalizeHex(primaryHex);
  const primary = hexToOklch(primaryHex);
  // No silent fallback. A generator that answers a typo with a plausible palette is worse than
  // one that answers nothing, because the designer never learns the input was wrong.
  if (!normalized || !primary) return null;

  const params = STRATEGIES[options.strategy ?? 'balanced'] ?? STRATEGIES.balanced;
  const chartCount = Math.max(1, Math.round(options.chartCount ?? params.chartCount));

  const achromatic = primary.c < ACHROMATIC_CHROMA;
  const brandHue = achromatic ? DEFAULT_BRAND_HUE : primary.h;

  /**
   * How much colour this brand carries, relative to a typical mid-chroma brand. Derived
   * colours scale with it, so a muted enterprise navy produces a muted system and a saturated
   * consumer brand produces a loud one — rather than both landing on the same stock palette.
   */
  const chromaStrength = clamp(primary.c / 0.14, 0.65, 1.15);

  /**
   * The primary's lightness, pulled into the band a UI colour can actually work in. Used only
   * for the derived colours: a near-black brand must not drag every status colour down with it
   * to where none of them can carry text.
   */
  const normalizedLightness = clamp(primary.l, 0.5, 0.72);

  const neutral: Oklch = {
    l: 0.56,
    // A tint, not a grey. Neutral surfaces that carry a trace of the brand hue read as part of
    // the system; a flat grey next to a warm primary reads as a different product.
    c: clamp(primary.c * params.neutralTint, 0.006, 0.018),
    h: brandHue
  };

  const statusLightness = clamp(0.62 + (normalizedLightness - 0.6) * 0.35, 0.58, 0.68);
  const statusChroma = clamp(0.15 * chromaStrength * params.chromaScale, 0.1, 0.18);

  const infoAnchor =
    INFO_HUES.reduce((furthest, candidate) =>
      hueDistance(candidate, brandHue) > hueDistance(furthest, brandHue) ? candidate : furthest
    );

  const status = (anchor: number, lightnessOffset: number, weight: number): Oklch => ({
    // The anchor leads and the brand follows, capped: a tint of the brand, never a takeover.
    h: moveHueToward(anchor, brandHue, params.statusHarmony, params.maxStatusHueShift),
    l: clamp(statusLightness + lightnessOffset, 0.55, 0.78),
    c: statusChroma * weight
  });

  const accent: Oklch = {
    h: wrapHue(brandHue + params.accentHueDelta),
    l: clamp(normalizedLightness + 0.04, 0.56, 0.74),
    c: clamp(Math.max(primary.c * 1.05, 0.11) * params.chromaScale, 0.09, 0.2)
  };

  const secondary: Oklch = {
    h: wrapHue(brandHue + params.secondaryHueDelta),
    l: clamp(normalizedLightness + 0.06, 0.58, 0.74),
    c: clamp(Math.max(primary.c * 0.85, 0.09) * params.chromaScale, 0.08, 0.18)
  };

  /**
   * The golden angle. Stepping hue by 137.508° never revisits a previous hue for any practical
   * count, which is the property a categorical palette needs and an even division of the circle
   * does not have: eight colours at 45° apart put series 1 and 5 on opposite sides of the wheel
   * but series 1 and 2 uncomfortably close.
   */
  const chartChroma = clamp(Math.max(primary.c * 0.95, 0.11) * params.chromaScale, 0.1, 0.18);
  const chartLightness = clamp(normalizedLightness + 0.1, 0.6, 0.72);
  const charts = Array.from({ length: chartCount }, (_, index) =>
    toSeedHex({
      h: wrapHue(brandHue + index * params.chartHueStep),
      l: clamp(chartLightness + CHART_LIGHTNESS_OFFSETS[index % CHART_LIGHTNESS_OFFSETS.length], 0.52, 0.8),
      c: chartChroma
    })
  );

  return {
    neutral: toSeedHex(neutral),
    // Byte-identical, not re-derived. This is the one colour the designer chose.
    primary: normalized,
    danger: toSeedHex(status(STATUS_HUES.danger, 0, STATUS_CHROMA_WEIGHT.danger)),
    success: toSeedHex(status(STATUS_HUES.success, 0.02, STATUS_CHROMA_WEIGHT.success)),
    warning: toSeedHex(status(STATUS_HUES.warning, 0.08, STATUS_CHROMA_WEIGHT.warning)),
    info: toSeedHex(status(infoAnchor, 0.03, STATUS_CHROMA_WEIGHT.info)),
    accent: toSeedHex(accent),
    secondary: toSeedHex(secondary),
    charts
  };
}

/** Whether a brand colour is too close to grey for its hue to mean anything. */
export function isAchromaticSeed(hex: string): boolean {
  const color = hexToOklch(hex);
  return color ? color.c < ACHROMATIC_CHROMA : false;
}

/**
 * Two roles that mean different things, rendered as the same colour.
 *
 * The derivation places accent and secondary at fixed angles from the brand and each status
 * colour at its own anchor, and nothing checks whether those landing spots overlap. For some
 * brand hues they do, badly: a blue brand puts its secondary at 159 degrees, which is where
 * success already lives, and the two come out 0.006 apart — the same colour. A red brand puts
 * danger 4 degrees from primary, so confirm and delete are the same button.
 *
 * This is reported rather than corrected. Moving a status hue to dodge a brand would break the
 * rule the whole engine rests on — danger is red because danger is red — and moving the brand
 * is not the algorithm's call. What the designer needs is to be told, early, that one of these
 * roles has to be set by hand.
 */
export interface SeedCollision {
  roles: [string, string];
  distance: number;
}

/**
 * Below this, two solid fills in a UI read as the same colour.
 *
 * Not the just-noticeable difference, which is around 0.02: two swatches side by side at 0.03
 * are visibly different, but the same two seen minutes apart on different screens are not
 * something anyone can tell apart. Calibrated against the ten QA brands so that it names the
 * three genuine collisions and stays quiet about the rest — a warning that fires on most
 * palettes teaches people to ignore it.
 */
export const SEED_COLLISION_THRESHOLD = 0.05;

/** Role pairs whose meanings are distinct enough that sharing a colour is a defect. */
const DISTINCT_ROLES = ['primary', 'danger', 'success', 'warning', 'info', 'accent', 'secondary'] as const;

export function findSeedCollisions(
  seeds: GeneratedSystemSeeds,
  threshold = SEED_COLLISION_THRESHOLD
): SeedCollision[] {
  const collisions: SeedCollision[] = [];

  for (let i = 0; i < DISTINCT_ROLES.length; i += 1) {
    for (let j = i + 1; j < DISTINCT_ROLES.length; j += 1) {
      const a = hexToOklch(seeds[DISTINCT_ROLES[i]]);
      const b = hexToOklch(seeds[DISTINCT_ROLES[j]]);
      if (!a || !b) continue;

      const distance = oklabDistance(a, b);
      if (distance < threshold) {
        collisions.push({ roles: [DISTINCT_ROLES[i], DISTINCT_ROLES[j]], distance });
      }
    }
  }

  return collisions.sort((left, right) => left.distance - right.distance);
}
