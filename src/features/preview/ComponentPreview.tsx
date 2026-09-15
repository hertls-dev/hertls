import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { rgbaToHex } from '../../lib/color';
import { resolveColor } from '../../lib/variableSpecRules';
import { SectionCard } from '../../shared/ui/SectionCard';

const THEMES = ['Light', 'Dark'] as const;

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

/**
 * The Spec Gate reports contrast ratios; this shows what they look like. A card, a body
 * paragraph, an input and two buttons is little enough to read at a glance and wide enough to
 * exercise most of the roles a component actually binds to — surface, content, border, action
 * and one status pairing, in both themes side by side so a regression in Dark can't hide.
 *
 * Pure function of `library`: no local state, so a new brand colour or a fresh Sync shows up
 * here on the very next render without any extra wiring.
 */
export function ComponentPreview({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  const hasSemantic = library.variables.collections.some((collection) => collection.role === 'SEMANTIC');
  if (!hasSemantic) return null;

  return (
    <SectionCard title={copy.preview.title} description={copy.preview.description}>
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
                  borderColor: t['color/border/default'] ?? undefined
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
                    borderColor: t['color/input/border'] ?? undefined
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

                <div className="component-preview__actions">
                  <button
                    type="button"
                    style={{ background: t['color/action/primary/bg'] ?? undefined, color: t['color/action/primary/fg'] ?? undefined }}
                  >
                    {copy.preview.primaryAction}
                  </button>
                  <button
                    type="button"
                    style={{
                      background: t['color/action/secondary/bg'] ?? undefined,
                      color: t['color/action/secondary/fg'] ?? undefined,
                      borderColor: t['color/border/default'] ?? undefined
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
