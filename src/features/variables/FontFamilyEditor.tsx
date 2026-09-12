import type { DesignVariable, TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { findCollection } from '../../lib/derive';

/**
 * One global typeface, held as a single Scale primitive that the Semantic role
 * `font-family/default` aliases — the same primitive/role split the colour ramps and the type
 * scale use, so text styles bind to the consumable tier like every other style.
 *
 * It is what makes the font *global*: six text styles reading one variable, rather than the same
 * string typed six times.
 */

export const FONT_FAMILY_VARIABLE = 'font-family/sans';

/** Fonts Figma ships with, so a pick here resolves in any file without an upload. */
export const FONT_FAMILY_OPTIONS = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Work Sans',
  'DM Sans',
  'IBM Plex Sans',
  'Space Grotesk',
  'Source Sans Pro',
  'Noto Sans'
] as const;

export const DEFAULT_FONT_FAMILY = 'Inter';

export function createInitialFontFamily(): string {
  return DEFAULT_FONT_FAMILY;
}

/** Reads the choice back out of the library so the control re-opens on what was synced. */
export function deriveFontFamily(library: TokenLibrary): string {
  const scale = findCollection(library, 'SCALE');
  const variable = scale?.variables.find((candidate) => candidate.name === FONT_FAMILY_VARIABLE);
  const value = variable?.valuesByMode.value;
  return typeof value === 'string' && value.trim() !== '' ? value : DEFAULT_FONT_FAMILY;
}

export function createFontFamilyVariable(fontFamily: string): DesignVariable {
  return {
    id: 'scale-font-family-default',
    name: FONT_FAMILY_VARIABLE,
    resolvedType: 'STRING',
    description: 'The typeface itself. The Semantic role font-family/default aliases this; text styles bind to the role.',
    scopes: ['FONT_FAMILY'],
    codeSyntax: [{ platform: 'WEB', value: `var(--${FONT_FAMILY_VARIABLE.replace(/\//g, '-')})` }],
    valuesByMode: { value: fontFamily }
  };
}

export function FontFamilyEditor({
  fontFamily,
  onFontFamilyChange,
  copy
}: {
  fontFamily: string;
  onFontFamilyChange: (fontFamily: string) => void;
  copy: AppCopy;
}) {
  const text = copy.variables.fontFamily;
  const isCustom = !FONT_FAMILY_OPTIONS.includes(fontFamily as (typeof FONT_FAMILY_OPTIONS)[number]);

  return (
    <div className="font-family-editor">
      <p>{text.description}</p>
      <div className="font-family-editor__controls">
        <label>
          <span>{text.label}</span>
          <select
            value={isCustom ? '__custom__' : fontFamily}
            onChange={(event) => onFontFamilyChange(event.target.value === '__custom__' ? '' : event.target.value)}
          >
            {FONT_FAMILY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
            <option value="__custom__">{text.custom}</option>
          </select>
        </label>
        <label>
          <span>{text.nameLabel}</span>
          <input
            value={fontFamily}
            placeholder={DEFAULT_FONT_FAMILY}
            onChange={(event) => onFontFamilyChange(event.target.value)}
          />
        </label>
      </div>
      <p className="font-family-editor__preview" style={{ fontFamily: `${fontFamily || DEFAULT_FONT_FAMILY}, sans-serif` }}>
        {text.preview}
      </p>
      <p className="font-family-editor__note">
        <code>{FONT_FAMILY_VARIABLE}</code> · {text.note}
      </p>
    </div>
  );
}
