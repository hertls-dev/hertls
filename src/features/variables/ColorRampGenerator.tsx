import { useMemo, useState } from 'react';
import type { AppCopy } from '../../i18n';
import type { TokenLibrary } from '../../domain/types';
import { isRgbaColor, rgbaToHex } from '../../lib/color';
import { findVariableValue } from '../../lib/derive';
import { BASE_RAMP_STEP, generateColorRamp } from '../../lib/colorRamp';

export const SYSTEM_COLOR_ROLES = [
  {
    id: 'neutral',
    name: 'color/neutral',
    hex: '#C2B1A9',
    priority: 'core',
    semanticTargets: ['color/surface/*', 'color/content/*', 'color/border/*']
  },
  {
    id: 'primary',
    name: 'color/primary',
    hex: '#2AC0EB',
    priority: 'core',
    semanticTargets: ['color/action/primary/*', 'color/content/link', 'color/border/focus']
  },
  {
    id: 'danger',
    name: 'color/danger',
    hex: '#D54E0F',
    priority: 'conditional',
    semanticTargets: ['color/action/danger/*', 'color/status/danger/*']
  },
  {
    id: 'success',
    name: 'color/success',
    hex: '#2E9F6E',
    priority: 'conditional',
    semanticTargets: ['color/status/success/bg', 'color/status/success/fg', 'color/status/success/border']
  },
  {
    id: 'warning',
    name: 'color/warning',
    hex: '#AF7A1C',
    priority: 'conditional',
    semanticTargets: ['color/status/warning/bg', 'color/status/warning/fg', 'color/status/warning/border']
  },
  {
    id: 'info',
    name: 'color/info',
    hex: '#2A7FEB',
    priority: 'conditional',
    semanticTargets: ['color/status/info/bg', 'color/status/info/fg', 'color/status/info/border']
  },
  {
    id: 'accent',
    name: 'color/accent',
    hex: '#E79882',
    priority: 'optional',
    semanticTargets: ['color/surface/accent', 'color/content/accent', 'color/border/accent', 'color/status/featured/*']
  },
  {
    id: 'secondary',
    name: 'color/secondary-brand',
    hex: '#AF521C',
    priority: 'optional',
    semanticTargets: ['color/brand/secondary/*']
  },
  {
    id: 'chart',
    name: 'color/chart-1',
    hex: '#7A5AF8',
    priority: 'optional',
    semanticTargets: ['color/chart/series-1', 'color/chart/series-2', 'color/chart/series-3']
  }
] as const;

type SystemColorPriority = (typeof SYSTEM_COLOR_ROLES)[number]['priority'];

export interface SystemColorInput {
  id: string;
  name: string;
  hex: string;
  priority: SystemColorPriority;
  semanticTargets: string[];
}

export function createInitialSystemColors(): SystemColorInput[] {
  return SYSTEM_COLOR_ROLES.map((role) => ({
    ...role,
    semanticTargets: [...role.semanticTargets]
  }));
}

/** Reads each role's base hex back out of the ramp step that carries it. */
export function deriveSystemColors(library: TokenLibrary): SystemColorInput[] {
  return createInitialSystemColors().map((role) => {
    const base = findVariableValue(library, 'PRIMITIVES', `${role.name}/${BASE_RAMP_STEP}`);
    return isRgbaColor(base) ? { ...role, hex: rgbaToHex(base) } : role;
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

  const generated = useMemo(
    () =>
      colors.map((color) => ({
        ...color,
        ramp: generateColorRamp(color.name, color.hex)
      })),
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
          base: color.hex,
          variables: color.ramp?.map((step) => ({
            name: step.name,
            value: step.hex,
            codeSyntax: step.cssVariable,
            responsibility: step.responsibility
          }))
        })),
        null,
        2
      ),
    [copy, generated]
  );

  function updateColor(id: string, field: 'name' | 'hex', value: string): void {
    onColorsChange(colors.map((color) => (color.id === id ? { ...color, [field]: value } : color)));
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
              <span>{copy.variables.ramp.baseHex}</span>
              <input value={color.hex} onChange={(event) => updateColor(color.id, 'hex', event.target.value)} />
            </label>
            <div className="semantic-targets" aria-label={copy.variables.ramp.semanticTargets}>
              {color.semanticTargets.map((target) => (
                <code key={target}>{target}</code>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="ramp-list">
        {generated.map((color) => (
          <article key={color.id} className="ramp-card">
            <div className="ramp-card__title">
              <strong>{copy.variables.ramp.roles[color.id as keyof typeof copy.variables.ramp.roles]}</strong>
              <code>{color.hex}</code>
            </div>
            {color.ramp ? (
              <div className="ramp-swatches" aria-label={`${color.name} ramp`}>
                {color.ramp.map((step) => (
                  <div key={step.name} className="ramp-swatch">
                    <span style={{ background: step.hex }} />
                    <strong>
                      {step.step}
                      {step.isBase ? ` · ${copy.variables.ramp.baseStep}` : ''}
                    </strong>
                    <code>{step.hex}</code>
                    <small>{step.responsibility}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="ramp-error">{copy.variables.ramp.invalidHex}</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
