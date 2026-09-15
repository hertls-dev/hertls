import { useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { rgbaToHex } from '../../lib/color';
import { resolveColor, resolveNumber } from '../../lib/variableSpecRules';
import { SectionCard } from '../../shared/ui/SectionCard';

const THEMES = ['Light', 'Dark'] as const;

// The exact Figma mode names Semantic carries for density — matches what a real export's
// manifest.json lists under Semantic.modes, not a label invented for this preview.
const DENSITIES = ['Default', 'Compact', 'Comfortable'] as const;
type Density = (typeof DENSITIES)[number];

const TOKENS = [
  'color/surface/default',
  'color/surface/raised',
  'color/content/primary',
  'color/content/secondary',
  'color/content/link',
  'color/border/default',
  'color/action/primary/bg',
  'color/action/primary/fg',
  'color/action/secondary/bg',
  'color/action/secondary/fg',
  'color/input/bg',
  'color/input/fg',
  'color/input/border',
  'color/status/success/bg',
  'color/status/success/fg',
  'color/status/success/border'
] as const;

type TokenName = (typeof TOKENS)[number];

/** Every token this mockup needs, resolved to a hex string for one theme — or `null` for a
 *  token the library doesn't have yet, so the caller can fall back rather than render `undefined`. */
function resolveTheme(library: TokenLibrary, themeMode: string): Record<TokenName, string | null> {
  return Object.fromEntries(
    TOKENS.map((token) => {
      const value = resolveColor(library, 'Semantic', token, themeMode);
      return [token, value ? rgbaToHex(value) : null];
    })
  ) as Record<TokenName, string | null>;
}

interface DensityMetrics {
  cardPadding: number;
  gap: number;
  cardRadius: number;
  controlRadius: number;
  controlHeight: number;
}

/** Falls back to sensible defaults rather than collapsing the layout if a role is missing. */
function resolveDensity(library: TokenLibrary, densityMode: string): DensityMetrics {
  const read = (name: string, fallback: number) => resolveNumber(library, 'Semantic', name, densityMode) ?? fallback;
  return {
    cardPadding: read('space/component/padding-lg', 20),
    gap: read('space/component/gap-sm', 8),
    cardRadius: read('radius/component/lg', 12),
    controlRadius: read('radius/component/md', 8),
    controlHeight: read('size/control/md', 36)
  };
}

/**
 * The Spec Gate reports contrast ratios; this shows what they look like. A card, a body
 * paragraph, an input and two buttons is little enough to read at a glance and wide enough to
 * exercise most of the roles a component actually binds to — surface, content, border, action
 * and one status pairing, in both themes side by side so a regression in Dark can't hide.
 *
 * Density sits alongside theme rather than as a second grid: Compact and Comfortable are a real
 * mode on Semantic, not a cosmetic option, and switching it live is what actually shows a
 * designer what "density-aware" produced instead of asking them to trust the word.
 *
 * Colour is a pure function of `library`; density is local UI state, since it picks which of the
 * library's own three modes to look at rather than changing anything in it.
 */
export function ComponentPreview({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  const [density, setDensity] = useState<Density>('Default');
  const hasSemantic = library.variables.collections.some((collection) => collection.role === 'SEMANTIC');
  if (!hasSemantic) return null;

  const metrics = resolveDensity(library, density);

  return (
    <SectionCard
      title={copy.preview.title}
      description={copy.preview.description}
      aside={
        <div className="component-preview__density" role="radiogroup" aria-label={copy.preview.densityLabel}>
          {DENSITIES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={density === option}
              className={`component-preview__density-option${density === option ? ' component-preview__density-option--active' : ''}`}
              onClick={() => setDensity(option)}
            >
              {copy.preview.density[option === 'Default' ? 'default' : option === 'Compact' ? 'compact' : 'comfortable']}
            </button>
          ))}
        </div>
      }
    >
      <div className="component-preview">
        {THEMES.map((theme) => {
          const t = resolveTheme(library, theme);
          return (
            <div
              key={theme}
              className="component-preview__theme"
              style={{ background: t['color/surface/default'] ?? undefined, color: t['color/content/primary'] ?? undefined }}
            >
              <span className="component-preview__theme-label">{theme}</span>
              <div
                className="component-preview__card"
                style={{
                  background: t['color/surface/raised'] ?? undefined,
                  borderColor: t['color/border/default'] ?? undefined,
                  padding: metrics.cardPadding,
                  gap: metrics.gap,
                  borderRadius: metrics.cardRadius
                }}
              >
                <h4 style={{ color: t['color/content/primary'] ?? undefined }}>{copy.preview.cardTitle}</h4>
                <p style={{ color: t['color/content/secondary'] ?? undefined }}>
                  {copy.preview.cardBody} <a style={{ color: t['color/content/link'] ?? undefined }}>{copy.preview.cardLink}</a>
                </p>

                <input
                  className="component-preview__input"
                  readOnly
                  placeholder={copy.preview.inputPlaceholder}
                  style={{
                    background: t['color/input/bg'] ?? undefined,
                    color: t['color/input/fg'] ?? undefined,
                    borderColor: t['color/input/border'] ?? undefined,
                    borderRadius: metrics.controlRadius,
                    height: metrics.controlHeight
                  }}
                />

                <span
                  className="component-preview__badge"
                  style={{
                    background: t['color/status/success/bg'] ?? undefined,
                    color: t['color/status/success/fg'] ?? undefined,
                    borderColor: t['color/status/success/border'] ?? undefined
                  }}
                >
                  {copy.preview.badge}
                </span>

                <div className="component-preview__actions" style={{ gap: metrics.gap }}>
                  <button
                    type="button"
                    style={{
                      background: t['color/action/primary/bg'] ?? undefined,
                      color: t['color/action/primary/fg'] ?? undefined,
                      borderRadius: metrics.controlRadius,
                      height: metrics.controlHeight
                    }}
                  >
                    {copy.preview.primaryAction}
                  </button>
                  <button
                    type="button"
                    style={{
                      background: t['color/action/secondary/bg'] ?? undefined,
                      color: t['color/action/secondary/fg'] ?? undefined,
                      borderColor: t['color/border/default'] ?? undefined,
                      borderRadius: metrics.controlRadius,
                      height: metrics.controlHeight
                    }}
                  >
                    {copy.preview.secondaryAction}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}
