import { useEffect, useMemo, useState } from 'react';
import type { AppCopy } from '../../i18n';
import type { TokenLibrary } from '../../domain/types';
import { brandRoleElementId } from '../../lib/checkLocate';
import { isRgbaColor } from '../../lib/color';
import { findVariableValue } from '../../lib/derive';
import { Disclosure } from '../../shared/ui/Disclosure';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  BASE_RAMP_STEP,
  contrastRatio,
  generateAlphaRamp,
  generateColorRamp,
  pickOnColor,
  TEXT_CONTRAST_REFERENCE_STEP,
  TEXT_STEP_TARGETS
} from '../../lib/colorRamp';
import type { ColorRampStep } from '../../lib/colorRamp';
import {
  deriveSystemColorSeeds,
  findSeedCollisions,
  type GeneratedSystemSeeds,
  isAchromaticSeed,
  type ColorGenerationStrategy
} from '../../lib/systemColorSeed';

/** The series a chart palette publishes. One ramp each, one semantic role each. */
export const CHART_SERIES = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/**
 * Role labels, with the chart series numbered rather than listed.
 *
 * Eight chart roles would otherwise need eight copy entries in each language saying the same
 * thing with a different digit — and a `roles[id]` lookup that quietly returns undefined for
 * every one of them, which is what a `keyof` cast was hiding here.
 */
function chartSeriesIndex(roleId: string): number | null {
  const match = /^chart-(\d+)$/.exec(roleId);
  return match ? Number(match[1]) : null;
}

export function roleLabel(copy: AppCopy, roleId: string): string {
  const series = chartSeriesIndex(roleId);
  if (series !== null) return copy.variables.ramp.chartSeries.replace('{n}', String(series));
  return copy.variables.ramp.roles[roleId as keyof typeof copy.variables.ramp.roles] ?? roleId;
}

export function roleUsage(copy: AppCopy, roleId: string): string {
  if (chartSeriesIndex(roleId) !== null) return copy.variables.ramp.roleUsage.chart;
  return copy.variables.ramp.roleUsage[roleId as keyof typeof copy.variables.ramp.roleUsage] ?? '';
}
import {
  formatOklch,
  isOutOfSrgbGamut,
  parseColorInput,
  parseOklch,
  rgbaToHex,
  rgbToOklch
} from '../../lib/oklch';

/**
 * The seed is editable in either notation, and switching between them is lossless in the
 * direction that matters: hex has one OKLCH reading, and an in-gamut OKLCH has one hex. A
 * designer who wants to move a scale's hue without touching its lightness needs the OKLCH
 * form to do it in, which is the whole reason this toggle exists rather than a read-only
 * readout.
 */
function toOklchNotation(input: string): string | null {
  if (parseOklch(input)) return null;
  const rgba = parseColorInput(input);
  return rgba ? formatOklch(rgbToOklch(rgba)) : null;
}

/**
 * The three axes at swatch width. Full `oklch()` notation does not fit a 74px column, and a
 * truncated one would read as a different colour — so the axes are labelled and the exact
 * string stays one hover away.
 */
function compactOklch(coords: { l: number; c: number; h: number }): string {
  return `L ${(coords.l * 100).toFixed(0)} C ${coords.c.toFixed(3).replace(/^0/, '')} H ${coords.h.toFixed(0)}`;
}

/**
 * The two text steps are the only ones the curve solves for a contrast floor rather than a
 * position, so they are the only ones whose measurement is a decision rather than a
 * consequence. Reporting it here is what stops a designer learning that a seed failed its own
 * floor only after syncing and scrolling to the Spec Gate.
 */
function textContrast(ramp: ColorRampStep[], step: number): { ratio: number; target: number; passes: boolean } | null {
  const target = TEXT_STEP_TARGETS[step];
  if (target === undefined) return null;

  const ratio = contrastRatio(ramp[step - 1].rgba, ramp[TEXT_CONTRAST_REFERENCE_STEP - 1].rgba);
  return { ratio: Number(ratio.toFixed(2)), target, passes: ratio >= target };
}

/** A seed typed in OKLCH can ask for more chroma than a display can render. Say so. */
function outOfGamut(input: string): boolean {
  const requested = parseOklch(input);
  return requested ? isOutOfSrgbGamut(requested) : false;
}

function toHexNotation(input: string): string | null {
  if (!parseOklch(input)) return null;
  const rgba = parseColorInput(input);
  return rgba ? rgbaToHex(rgba) : null;
}

export const SYSTEM_COLOR_ROLES = [
  {
    id: 'neutral',
    name: 'color/neutral',
    base: '#11111B',
    priority: 'core',
    semanticTargets: ['color/surface/*', 'color/content/*', 'color/border/*']
  },
  {
    id: 'primary',
    name: 'color/primary',
    base: '#89B4FA',
    priority: 'core',
    semanticTargets: ['color/action/primary/*', 'color/content/link', 'color/border/focus']
  },
  {
    id: 'danger',
    name: 'color/danger',
    base: '#F38BA8',
    priority: 'conditional',
    semanticTargets: ['color/action/danger/*', 'color/status/danger/*']
  },
  {
    id: 'success',
    name: 'color/success',
    base: '#A6E3A1',
    priority: 'conditional',
    semanticTargets: ['color/status/success/bg', 'color/status/success/fg', 'color/status/success/border']
  },
  {
    id: 'warning',
    name: 'color/warning',
    base: '#F9E2AF',
    priority: 'conditional',
    semanticTargets: ['color/status/warning/bg', 'color/status/warning/fg', 'color/status/warning/border']
  },
  {
    id: 'info',
    name: 'color/info',
    base: '#89DCEB',
    priority: 'conditional',
    semanticTargets: ['color/status/info/bg', 'color/status/info/fg', 'color/status/info/border']
  },
  {
    id: 'accent',
    name: 'color/accent',
    base: '#CBA6F7',
    priority: 'optional',
    semanticTargets: ['color/surface/accent', 'color/content/accent', 'color/border/accent', 'color/status/featured/*']
  },
  {
    id: 'secondary',
    name: 'color/secondary-brand',
    base: '#94E2D5',
    priority: 'optional',
    semanticTargets: ['color/brand/secondary/*']
  },
  /**
   * Eight categorical series, not three shades of one hue.
   *
   * The previous model pointed `series-1/2/3` at steps 9, 7 and 5 of a single ramp — a
   * sequential palette wearing a categorical label. Three shades of the same blue tell a reader
   * that the series are ordered and related, which for a bar chart of unrelated categories is
   * simply wrong, and the three become indistinguishable the moment the chart is small.
   *
   * The defaults below are what the seed engine produces from the default primary, so a
   * library that is never generated still ships a coherent set rather than eight hand-picked
   * approximations.
   */
  {
    id: 'chart-1',
    name: 'color/chart-1',
    base: '#7BA5E9',
    priority: 'optional',
    semanticTargets: ['color/chart/series-1']
  },
  {
    id: 'chart-2',
    name: 'color/chart-2',
    base: '#F19B81',
    priority: 'optional',
    semanticTargets: ['color/chart/series-2']
  },
  {
    id: 'chart-3',
    name: 'color/chart-3',
    base: '#3AAE94',
    priority: 'optional',
    semanticTargets: ['color/chart/series-3']
  },
  {
    id: 'chart-4',
    name: 'color/chart-4',
    base: '#D6A9F1',
    priority: 'optional',
    semanticTargets: ['color/chart/series-4']
  },
  {
    id: 'chart-5',
    name: 'color/chart-5',
    base: '#C6A853',
    priority: 'optional',
    semanticTargets: ['color/chart/series-5']
  },
  {
    id: 'chart-6',
    name: 'color/chart-6',
    base: '#61C5EE',
    priority: 'optional',
    semanticTargets: ['color/chart/series-6']
  },
  {
    id: 'chart-7',
    name: 'color/chart-7',
    base: '#D88095',
    priority: 'optional',
    semanticTargets: ['color/chart/series-7']
  },
  {
    id: 'chart-8',
    name: 'color/chart-8',
    base: '#87C382',
    priority: 'optional',
    semanticTargets: ['color/chart/series-8']
  }
] as const;

type SystemColorPriority = (typeof SYSTEM_COLOR_ROLES)[number]['priority'];

export interface SystemColorInput {
  id: string;
  name: string;
  /** The seed a designer typed: hex, or CSS `oklch()`. */
  base: string;
  priority: SystemColorPriority;
  semanticTargets: string[];
}

/** Which generated seed drives which role. Chart series take one seed each, in order. */
const SEED_FOR_ROLE: Record<string, (seeds: NonNullable<ReturnType<typeof deriveSystemColorSeeds>>) => string> = {
  neutral: (seeds) => seeds.neutral,
  primary: (seeds) => seeds.primary,
  danger: (seeds) => seeds.danger,
  success: (seeds) => seeds.success,
  warning: (seeds) => seeds.warning,
  info: (seeds) => seeds.info,
  accent: (seeds) => seeds.accent,
  secondary: (seeds) => seeds.secondary,
  ...Object.fromEntries(
    CHART_SERIES.map((series) => [`chart-${series}`, (seeds: GeneratedSystemSeeds) => seeds.charts[series - 1]])
  )
};

/**
 * Overwrite every role a generated system covers, and leave anything it does not alone. A role
 * the engine has no opinion about keeps whatever the designer put there.
 */
export function applyGeneratedSeeds(colors: SystemColorInput[], primaryHex: string, strategy: ColorGenerationStrategy): SystemColorInput[] | null {
  const seeds = deriveSystemColorSeeds(primaryHex, { strategy });
  if (!seeds) return null;

  return colors.map((color) => {
    const pick = SEED_FOR_ROLE[color.id];
    return pick ? { ...color, base: pick(seeds) } : color;
  });
}

export function createInitialSystemColors(): SystemColorInput[] {
  return SYSTEM_COLOR_ROLES.map((role) => ({
    ...role,
    semanticTargets: [...role.semanticTargets]
  }));
}

/** Reads each role's seed colour back out of the ramp step that carries it. */
export function deriveSystemColors(library: TokenLibrary): SystemColorInput[] {
  return createInitialSystemColors().map((role) => {
    const base = findVariableValue(library, 'THEME', `${role.name}/${BASE_RAMP_STEP}`);
    return isRgbaColor(base) ? { ...role, base: rgbaToHex(base) } : role;
  });
}

export function ColorRampGenerator({
  colors,
  onColorsChange,
  onGenerate,
  copy,
  simplified = false
}: {
  colors: SystemColorInput[];
  onColorsChange: (colors: SystemColorInput[]) => void;
  /**
   * Fires only for the Generate button, never for a hand-edited row — the one action the brand
   * step is allowed to write into the library on its own, without a separate Sync click. Manual
   * edits to individual roles stay draft-only, like every other panel in this app.
   */
  onGenerate?: (colors: SystemColorInput[]) => void;
  copy: AppCopy;
  simplified?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  /**
   * Editor state, not token state. Which mode the designer is working in and which strategy
   * they picked describe how the values were arrived at, not what they are, so none of it is
   * written into Theme.
   */
  const [mode, setMode] = useState<'generated' | 'manual'>('generated');
  const [primarySeed, setPrimarySeed] = useState(
    () => colors.find((color) => color.id === 'primary')?.base ?? '#381E72'
  );
  const [strategy, setStrategy] = useState<ColorGenerationStrategy>('balanced');
  const [generatedAt, setGeneratedAt] = useState(0);
  const [simplifiedTouched, setSimplifiedTouched] = useState(false);
  // The full 12-step Light/Dark visualization for all sixteen roles is the single largest
  // thing this page can render — closed by default so a fresh Brand screen is one screen, not
  // eleven. Nothing here is a Spec Gate Locate target, unlike the row table above it, so it is
  // safe to build only once someone actually opens it.
  const [detailOpen, setDetailOpen] = useState(false);

  // Debounced 300ms: a partial hex mid-keystroke should not flash an "invalid" state or a
  // reshuffled preview grid on every character. The input itself stays instant; only the
  // preview, collision check and achromatic note wait for a pause.
  const [debouncedPrimarySeed, setDebouncedPrimarySeed] = useState(primarySeed);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedPrimarySeed(primarySeed), 300);
    return () => window.clearTimeout(timer);
  }, [primarySeed]);

  const seedPreview = useMemo(
    () => deriveSystemColorSeeds(debouncedPrimarySeed, { strategy }),
    [debouncedPrimarySeed, strategy]
  );
  /**
   * Told before the button is pressed, not after. The derivation places accent and secondary at
   * fixed angles from the brand and each status colour at its own anchor, and for some brands
   * those landing spots overlap — a blue brand puts secondary where success lives. Neither can
   * be moved automatically: a status hue is its meaning, and the brand is not the algorithm's
   * to change. So the designer is told which one role they will have to set by hand.
   */
  const collisions = useMemo(() => (seedPreview ? findSeedCollisions(seedPreview) : []), [seedPreview]);

  const simplifiedColors = useMemo(
    () => (seedPreview ? applyGeneratedSeeds(colors, debouncedPrimarySeed, strategy) : null),
    [colors, debouncedPrimarySeed, seedPreview, strategy]
  );

  useEffect(() => {
    if (!simplified || !simplifiedTouched || !simplifiedColors) return;
    if (JSON.stringify(simplifiedColors) === JSON.stringify(colors)) return;
    onColorsChange(simplifiedColors);
    onGenerate?.(simplifiedColors);
  }, [colors, onColorsChange, onGenerate, simplified, simplifiedColors, simplifiedTouched]);

  /**
   * Generating is a button, never a side effect of typing.
   *
   * Making the primary field overwrite the other roles as it changed would be one keystroke
   * away from destroying an afternoon of hand-tuning, and there is no undo here. So the seed
   * is previewed live and applied only when asked.
   */
  function generateSystem(): void {
    const next = applyGeneratedSeeds(colors, debouncedPrimarySeed, strategy);
    if (!next) return;
    onColorsChange(next);
    onGenerate?.(next);
    setGeneratedAt(Date.now());
    window.setTimeout(() => setGeneratedAt(0), 1600);
  }

  /**
   * Both themes, the on-colour and the alpha companion — the same four things
   * `createColorVariables` writes at sync time. Previewing only the light scale, which is what
   * this did, hid the half of the output that is hardest to get right: the dark curve is where
   * a seed collapses eight surfaces onto one value, and the whole ramp contract test suite
   * exists because of it.
   */
  const generated = useMemo(
    () =>
      colors.map((color) => {
        const light = generateColorRamp(color.name, color.base, 'light');
        const dark = generateColorRamp(color.name, color.base, 'dark');
        if (!light || !dark) return { ...color, light: null, dark: null, on: null, alpha: null };

        return {
          ...color,
          light,
          dark,
          on: pickOnColor(color.name, light),
          // Only the neutral carries an alpha ramp: a shadow is the system's own near-black at
          // reduced opacity, never a tinted hue. Mirrors createColorVariables.
          alpha:
            color.id === 'neutral'
              ? {
                  light: generateAlphaRamp(`${color.name}-alpha`, light[light.length - 1].rgba, 'light'),
                  dark: generateAlphaRamp(`${color.name}-alpha`, light[light.length - 1].rgba, 'dark')
                }
              : null
        };
      }),
    [colors]
  );

  const output = useMemo(
    () =>
      JSON.stringify(
        generated.map((color) => ({
          role: color.id,
          priority: color.priority,
          usage: roleUsage(copy, color.id),
          semanticTargets: color.semanticTargets,
          base: color.base,
          onColor: color.on
            ? { name: color.on.name, value: color.on.hex, against: color.on.against, ratio: color.on.ratio }
            : undefined,
          variables: color.light?.map((step, index) => ({
            name: step.name,
            light: { value: step.hex, oklch: step.oklch },
            dark: { value: color.dark![index].hex, oklch: color.dark![index].oklch },
            codeSyntax: step.cssVariable,
            responsibility: step.responsibility
          })),
          alpha: color.alpha?.light.map((step, index) => ({
            name: step.name,
            light: step.oklch,
            dark: color.alpha!.dark[index].oklch,
            responsibility: step.responsibility
          }))
        })),
        null,
        2
      ),
    [copy, generated]
  );

  function updateColor(id: string, field: 'name' | 'base', value: string): void {
    onColorsChange(colors.map((color) => (color.id === id ? { ...color, [field]: value } : color)));
  }

  function switchNotation(color: SystemColorInput): void {
    const next = toOklchNotation(color.base) ?? toHexNotation(color.base);
    if (next) updateColor(color.id, 'base', next);
  }

  async function copyOutput(): Promise<void> {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  if (simplified) {
    return (
      <section className="create-card create-card--brand">
        <div className="create-card__heading">
          <div>
            <p className="eyebrow">{copy.create.brand}</p>
            <h3>{copy.create.brand}</h3>
            <p>{copy.create.brandDescription}</p>
          </div>
        </div>
        <label className="create-field">
          <span>{copy.create.colorLabel}</span>
          <div className="color-input-wrap">
            <span className="color-input-swatch" style={{ background: seedPreview?.primary ?? '#381E72' }} aria-hidden="true" />
            <input
              value={primarySeed}
              onChange={(event) => {
                setSimplifiedTouched(true);
                setPrimarySeed(event.target.value);
              }}
              aria-invalid={seedPreview === null}
              aria-describedby="create-color-error"
            />
          </div>
        </label>
        <p className="create-field__error" id="create-color-error" role="alert">
          {seedPreview === null ? copy.create.invalidColor : ''}
        </p>
        {seedPreview ? (
          <div className="palette-preview" aria-label={copy.create.palette}>
            {[
              seedPreview.neutral,
              seedPreview.primary,
              seedPreview.danger,
              seedPreview.success,
              seedPreview.warning,
              seedPreview.info,
              seedPreview.accent,
              seedPreview.secondary,
              ...seedPreview.charts.slice(0, 4)
            ].map((hex, index) => <span key={`${hex}-${index}`} style={{ background: hex }} title={hex} />)}
          </div>
        ) : null}
        <small className="create-card__hint">{copy.create.palette}</small>
      </section>
    );
  }

  return (
    <div className="ramp-generator">
      <div className="ramp-generator__header">
        <div>
          <h3>{copy.variables.ramp.title}</h3>
          <p>{copy.variables.ramp.description}</p>
        </div>
        <div className="button-grid">
          <Button type="button" onClick={copyOutput}>
            {copied ? copy.variables.ramp.copied : copy.variables.ramp.copyJson}
          </Button>
        </div>
      </div>

      <div className="seed-generator" role="group" aria-labelledby="seed-generator-title">
        <RadioGroup className="seed-generator__modes" value={mode} onValueChange={(value) => setMode(value as typeof mode)}>
          {(['generated', 'manual'] as const).map((option) => (
            <label key={option} className="seed-generator__mode">
              <RadioGroupItem value={option} />
              <span>{copy.variables.ramp.generate.modes[option]}</span>
            </label>
          ))}
        </RadioGroup>

        {mode === 'generated' ? (
          <div className="seed-generator__body">
            <h4 id="seed-generator-title">{copy.variables.ramp.generate.title}</h4>
            <p>{copy.variables.ramp.generate.description}</p>

            <div className="seed-generator__controls">
              <label>
                <span>{copy.variables.ramp.generate.primaryLabel}</span>
                <input
                  value={primarySeed}
                  onChange={(event) => setPrimarySeed(event.target.value)}
                  aria-invalid={seedPreview === null}
                  aria-describedby="seed-generator-error"
                />
              </label>

              <fieldset className="seed-generator__strategy">
                <legend>{copy.variables.ramp.generate.strategyLabel}</legend>
                <RadioGroup value={strategy} onValueChange={(value) => setStrategy(value as ColorGenerationStrategy)}>
                  {(['conservative', 'balanced', 'expressive'] as const).map((option) => (
                    <label key={option}>
                      <RadioGroupItem value={option} />
                      <span>{copy.variables.ramp.generate.strategies[option]}</span>
                    </label>
                  ))}
                </RadioGroup>
                <small>{copy.variables.ramp.generate.strategyHint}</small>
              </fieldset>

              <Button type="button" onClick={generateSystem} disabled={seedPreview === null}>
                {generatedAt ? copy.variables.ramp.generate.generated : copy.variables.ramp.generate.action}
              </Button>
            </div>

            <p className="ramp-error" id="seed-generator-error" role="alert">
              {seedPreview === null ? copy.variables.ramp.invalidBase : ''}
            </p>

            {seedPreview ? (
              <>
                <div className="seed-preview" aria-label={copy.variables.ramp.generate.preview}>
                  {(
                    [
                      ['neutral', seedPreview.neutral],
                      ['primary', seedPreview.primary],
                      ['danger', seedPreview.danger],
                      ['success', seedPreview.success],
                      ['warning', seedPreview.warning],
                      ['info', seedPreview.info],
                      ['accent', seedPreview.accent],
                      ['secondary', seedPreview.secondary],
                      ...CHART_SERIES.map((series) => [`chart-${series}`, seedPreview.charts[series - 1]] as const)
                    ] as const
                  ).map(([role, hex]) => (
                    <div key={role} className="seed-preview__item">
                      <span style={{ background: hex }} />
                      <strong>{roleLabel(copy, role)}</strong>
                      <code>{hex}</code>
                    </div>
                  ))}
                </div>
                {/* A grey brand has no hue to inherit, and a designer should hear that from the
                    tool rather than wonder where the violet came from. */}
                {isAchromaticSeed(primarySeed) ? (
                  <p className="seed-generator__note">{copy.variables.ramp.generate.achromatic}</p>
                ) : null}
                {/* Said where the eight chart swatches are, not only in the README: this is the
                    moment someone decides a chart is finished. */}
                {collisions.length > 0 ? (
                  <p className="seed-generator__collision" role="alert">
                    {copy.variables.ramp.generate.collision.replace(
                      '{pairs}',
                      collisions
                        .map((collision) => collision.roles.map((role) => roleLabel(copy, role)).join(' = '))
                        .join('、')
                    )}
                  </p>
                ) : null}
                <p className="seed-generator__note">{copy.variables.ramp.generate.chartNote}</p>
                <p className="seed-generator__note">{copy.variables.ramp.generate.overwriteNote}</p>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="base-color-list">
        {colors.map((color) => (
          <div key={color.id} id={brandRoleElementId(color.id)} className="base-color-row">
            <div className="system-color-role">
              <strong>{roleLabel(copy, color.id)}</strong>
              <span className={`system-color-role__badge system-color-role__badge--${color.priority}`}>
                {copy.variables.ramp.priority[color.priority]}
              </span>
              <small>{roleUsage(copy, color.id)}</small>
            </div>
            <label>
              <span>{copy.variables.ramp.primitiveName}</span>
              <input value={color.name} onChange={(event) => updateColor(color.id, 'name', event.target.value)} />
            </label>
            <label>
              <span>{copy.variables.ramp.baseColor}</span>
              <input value={color.base} onChange={(event) => updateColor(color.id, 'base', event.target.value)} />
              <Button type="button" variant="outline" size="xs" className="justify-self-start rounded-full" onClick={() => switchNotation(color)}>
                {parseOklch(color.base) ? copy.variables.ramp.asHex : copy.variables.ramp.asOklch}
              </Button>
            </label>
            <div className="semantic-targets" aria-label={copy.variables.ramp.semanticTargets}>
              {color.semanticTargets.map((target) => (
                <code key={target}>{target}</code>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Disclosure
        title={copy.variables.ramp.showDetail}
        meta={copy.variables.ramp.themes}
        onToggle={setDetailOpen}
      >
      {detailOpen ? (
      <div className="ramp-list">
        {generated.map((color) => (
          <article key={color.id} className="ramp-card">
            <div className="ramp-card__title">
              <strong>{roleLabel(copy, color.id)}</strong>
              <div className="ramp-card__readout">
                {color.light ? <code>{color.light[BASE_RAMP_STEP - 1].oklch}</code> : null}
                <code>{color.light ? color.light[BASE_RAMP_STEP - 1].hex : color.base}</code>
                {outOfGamut(color.base) ? <em>{copy.variables.ramp.outOfGamut}</em> : null}
              </div>
            </div>

            {color.light && color.dark ? (
              <>
                {/*
                  One column per step, because the two scales mean the same thing step for step —
                  that is the property the whole architecture rests on, and stacking them is the
                  only way a designer can see it hold or break. The responsibility is written
                  once for the same reason: it is a property of the step, not of the theme.
                */}
                <div className="ramp-swatches" aria-label={`${color.name} ramp`}>
                  {color.light.map((step, index) => (
                    <div key={step.name} className="ramp-swatch">
                      <div className="ramp-swatch__pair">
                        <span style={{ background: step.hex }} title={`Light · ${step.hex} · ${step.oklch}`} />
                        <span
                          style={{ background: color.dark![index].hex }}
                          title={`Dark · ${color.dark![index].hex} · ${color.dark![index].oklch}`}
                        />
                      </div>
                      <strong>
                        {step.step}
                        {step.isBase ? ` · ${copy.variables.ramp.baseStep}` : ''}
                      </strong>
                      {([
                        [color.light!, step],
                        [color.dark!, color.dark![index]]
                      ] as const).map(([ramp, themeStep], row) => {
                        const measured = textContrast(ramp, themeStep.step);
                        return (
                          <code key={row} title={themeStep.oklch}>
                            {themeStep.hex}
                            <em>{compactOklch(themeStep.coords)}</em>
                            {measured ? (
                              <em
                                className={measured.passes ? 'is-pass' : 'is-fail'}
                                title={`${measured.ratio}:1, needs ${measured.target}:1`}
                              >
                                {measured.passes ? '✓' : '!'} {measured.ratio}:1
                              </em>
                            ) : null}
                          </code>
                        );
                      })}
                      <small>{step.responsibility}</small>
                    </div>
                  ))}
                </div>

                <div className="ramp-card__footer">
                  {/*
                    Whether the solid fill takes white or ink is measured per hue, not assumed.
                    It was already being written into the file at sync time; a designer changing
                    a seed could not see it flip until after the fact.
                  */}
                  {color.on ? (
                    <div className="ramp-oncolor">
                      <span style={{ background: color.light[BASE_RAMP_STEP - 1].hex, color: color.on.hex }}>Aa</span>
                      <div>
                        <strong>{copy.variables.ramp.onColor}</strong>
                        <small>
                          {copy.variables.ramp.against[color.on.against]} · {color.on.ratio}:1
                        </small>
                      </div>
                    </div>
                  ) : null}

                  {color.alpha ? (
                    <div className="ramp-alpha">
                      <strong>{copy.variables.ramp.alphaRamp}</strong>
                      <div className="ramp-alpha__steps">
                        {color.alpha.light.map((step, index) => (
                          <div key={step.name} className="ramp-alpha__step" title={step.responsibility}>
                            <span className="ramp-alpha__chip ramp-alpha__chip--light">
                              <i style={{ background: step.oklch }} />
                            </span>
                            <span className="ramp-alpha__chip ramp-alpha__chip--dark">
                              <i style={{ background: color.alpha!.dark[index].oklch }} />
                            </span>
                            <small>{Math.round((step.rgba.a ?? 1) * 100)}%</small>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="ramp-error">{copy.variables.ramp.invalidBase}</p>
            )}
          </article>
        ))}
      </div>
      ) : null}
      </Disclosure>
    </div>
  );
}
