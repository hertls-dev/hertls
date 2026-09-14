import { useMemo, useState } from 'react';
import type { AppCopy } from '../../i18n';
import type { TokenLibrary } from '../../domain/types';
import { isRgbaColor } from '../../lib/color';
import { findVariableValue } from '../../lib/derive';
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
  {
    id: 'chart',
    name: 'color/chart-1',
    base: '#89B4FA',
    priority: 'optional',
    semanticTargets: ['color/chart/series-1', 'color/chart/series-2', 'color/chart/series-3']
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
  copy
}: {
  colors: SystemColorInput[];
  onColorsChange: (colors: SystemColorInput[]) => void;
  copy: AppCopy;
}) {
  const [copied, setCopied] = useState(false);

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
          usage: copy.variables.ramp.roleUsage[color.id as keyof typeof copy.variables.ramp.roleUsage],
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

  return (
    <div className="ramp-generator">
      <div className="ramp-generator__header">
        <div>
          <h3>{copy.variables.ramp.title}</h3>
          <p>{copy.variables.ramp.description}</p>
        </div>
        <div className="button-grid">
          <button type="button" onClick={copyOutput}>
            {copied ? copy.variables.ramp.copied : copy.variables.ramp.copyJson}
          </button>
        </div>
      </div>

      <div className="base-color-list">
        {colors.map((color) => (
          <div key={color.id} className="base-color-row">
            <div className="system-color-role">
              <strong>{copy.variables.ramp.roles[color.id as keyof typeof copy.variables.ramp.roles]}</strong>
              <span className={`system-color-role__badge system-color-role__badge--${color.priority}`}>
                {copy.variables.ramp.priority[color.priority]}
              </span>
              <small>{copy.variables.ramp.roleUsage[color.id as keyof typeof copy.variables.ramp.roleUsage]}</small>
            </div>
            <label>
              <span>{copy.variables.ramp.primitiveName}</span>
              <input value={color.name} onChange={(event) => updateColor(color.id, 'name', event.target.value)} />
            </label>
            <label>
              <span>{copy.variables.ramp.baseColor}</span>
              <input value={color.base} onChange={(event) => updateColor(color.id, 'base', event.target.value)} />
              <button type="button" className="notation-toggle" onClick={() => switchNotation(color)}>
                {parseOklch(color.base) ? copy.variables.ramp.asHex : copy.variables.ramp.asOklch}
              </button>
            </label>
            <div className="semantic-targets" aria-label={copy.variables.ramp.semanticTargets}>
              {color.semanticTargets.map((target) => (
                <code key={target}>{target}</code>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="ramp-legend">{copy.variables.ramp.themes}</p>

      <div className="ramp-list">
        {generated.map((color) => (
          <article key={color.id} className="ramp-card">
            <div className="ramp-card__title">
              <strong>{copy.variables.ramp.roles[color.id as keyof typeof copy.variables.ramp.roles]}</strong>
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
                              <em className={measured.passes ? 'is-pass' : 'is-fail'}>
                                {measured.ratio}:1 {measured.passes ? '✓' : `< ${measured.target}`}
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
    </div>
  );
}
