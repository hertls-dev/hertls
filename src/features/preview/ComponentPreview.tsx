import { useState } from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { rgbaToHex } from '../../lib/color';
import { resolveColor, resolveNumber } from '../../lib/variableSpecRules';
import { SectionCard } from '../../shared/ui/SectionCard';

const THEMES = ['Light', 'Dark'] as const;
const DENSITIES = ['Default', 'Compact', 'Comfortable'] as const;
type Density = (typeof DENSITIES)[number];
type ThemeView = 'Split' | (typeof THEMES)[number];

const TOKENS = [
  'color/surface/default', 'color/surface/raised', 'color/content/primary', 'color/content/secondary',
  'color/content/link', 'color/border/default', 'color/action/primary/bg', 'color/action/primary/fg',
  'color/action/secondary/bg', 'color/action/secondary/fg', 'color/input/bg', 'color/input/fg',
  'color/input/border', 'color/status/success/bg', 'color/status/success/fg', 'color/status/success/border'
] as const;
type TokenName = (typeof TOKENS)[number];

function resolveTheme(library: TokenLibrary, themeMode: string): Record<TokenName, string | null> {
  return Object.fromEntries(TOKENS.map((token) => {
    const value = resolveColor(library, 'Semantic', token, themeMode);
    return [token, value ? rgbaToHex(value) : null];
  })) as Record<TokenName, string | null>;
}

interface DensityMetrics { cardPadding: number; gap: number; cardRadius: number; controlRadius: number; controlHeight: number; }
function resolveDensity(library: TokenLibrary, densityMode: string): DensityMetrics {
  const read = (name: string, fallback: number) => resolveNumber(library, 'Semantic', name, densityMode) ?? fallback;
  return { cardPadding: read('space/component/padding-lg', 20), gap: read('space/component/gap-sm', 8), cardRadius: read('radius/component/lg', 12), controlRadius: read('radius/component/md', 8), controlHeight: read('size/control/md', 36) };
}

/**
 * The Spec Gate reports contrast ratios; this shows what they look like. A card, a body
 * paragraph, an input and two buttons is little enough to read at a glance and wide enough to
 * exercise most of the roles a component actually binds to — surface, content, border, action
 * and one status pairing. Split stays the default so a regression in Dark can't hide; Light and
 * Dark on their own are for the focused look before an export.
 *
 * Density sits alongside theme rather than as a second grid: Compact and Comfortable are a real
 * mode on Semantic, not a cosmetic option, and switching it live is what actually shows a
 * designer what "density-aware" produced instead of asking them to trust the word.
 *
 * Colour is a pure function of `library`; theme view and density are local UI state, since they
 * pick which of the library's own modes to look at rather than changing anything in it.
 */
export function ComponentPreview({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  const [density, setDensity] = useState<Density>('Default');
  const [themeView, setThemeView] = useState<ThemeView>('Split');
  const hasSemantic = library.variables.collections.some((collection) => collection.role === 'SEMANTIC');
  if (!hasSemantic) return null;

  const metrics = resolveDensity(library, density);
  const visibleThemes = themeView === 'Split' ? THEMES : [themeView] as const;

  return (
    <SectionCard title={copy.preview.title} description={copy.preview.description}>
      <div className="component-preview__toolbar">
        <div className="component-preview__control">
          <span>{copy.preview.themeLabel}</span>
          <TabsPrimitive.Root value={themeView} onValueChange={(value) => setThemeView(value as ThemeView)}>
            <TabsPrimitive.List className="component-preview__density" aria-label={copy.preview.themeLabel}>
              {(['Split', 'Light', 'Dark'] as ThemeView[]).map((option) => (
                <TabsPrimitive.Trigger
                  key={option}
                  value={option}
                  className={`component-preview__density-option${themeView === option ? ' component-preview__density-option--active' : ''}`}
                >
                  {copy.preview.theme[option === 'Split' ? 'split' : option === 'Light' ? 'light' : 'dark']}
                </TabsPrimitive.Trigger>
              ))}
            </TabsPrimitive.List>
          </TabsPrimitive.Root>
        </div>
        <div className="component-preview__control">
          <span>{copy.preview.densityLabel}</span>
          <TabsPrimitive.Root value={density} onValueChange={(value) => setDensity(value as Density)}>
            <TabsPrimitive.List className="component-preview__density" aria-label={copy.preview.densityLabel}>
              {DENSITIES.map((option) => (
                <TabsPrimitive.Trigger
                  key={option}
                  value={option}
                  className={`component-preview__density-option${density === option ? ' component-preview__density-option--active' : ''}`}
                >
                  {copy.preview.density[option === 'Default' ? 'default' : option === 'Compact' ? 'compact' : 'comfortable']}
                </TabsPrimitive.Trigger>
              ))}
            </TabsPrimitive.List>
          </TabsPrimitive.Root>
        </div>
      </div>

      <div className={`component-preview${themeView === 'Split' ? '' : ' component-preview--single'}`}>
        {visibleThemes.map((theme) => {
          const t = resolveTheme(library, theme);
          return (
            <div key={theme} className="component-preview__theme" style={{ background: t['color/surface/default'] ?? undefined, color: t['color/content/primary'] ?? undefined }}>
              <span className="component-preview__theme-label">{theme}</span>
              <div className="component-preview__card" style={{ background: t['color/surface/raised'] ?? undefined, borderColor: t['color/border/default'] ?? undefined, padding: metrics.cardPadding, gap: metrics.gap, borderRadius: metrics.cardRadius }}>
                <h4 style={{ color: t['color/content/primary'] ?? undefined }}>{copy.preview.cardTitle}</h4>
                <p style={{ color: t['color/content/secondary'] ?? undefined }}>{copy.preview.cardBody} <span className="component-preview__demo-link" style={{ color: t['color/content/link'] ?? undefined }}>{copy.preview.cardLink}</span></p>
                <div className="component-preview__input" style={{ background: t['color/input/bg'] ?? undefined, color: t['color/input/fg'] ?? undefined, borderColor: t['color/input/border'] ?? undefined, borderRadius: metrics.controlRadius, height: metrics.controlHeight }}>{copy.preview.inputPlaceholder}</div>
                <span className="component-preview__badge" style={{ background: t['color/status/success/bg'] ?? undefined, color: t['color/status/success/fg'] ?? undefined, borderColor: t['color/status/success/border'] ?? undefined }}>{copy.preview.badge}</span>
                <div className="component-preview__actions" style={{ gap: metrics.gap }}>
                  <span className="component-preview__demo-action" style={{ background: t['color/action/primary/bg'] ?? undefined, color: t['color/action/primary/fg'] ?? undefined, borderRadius: metrics.controlRadius, height: metrics.controlHeight }}>{copy.preview.primaryAction}</span>
                  <span className="component-preview__demo-action" style={{ background: t['color/action/secondary/bg'] ?? undefined, color: t['color/action/secondary/fg'] ?? undefined, borderColor: t['color/border/default'] ?? undefined, borderRadius: metrics.controlRadius, height: metrics.controlHeight }}>{copy.preview.secondaryAction}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}
