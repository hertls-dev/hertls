/**
 * The typeface list and the variable it produces — data and pure functions, split out of
 * `FontFamilyEditor.tsx` for the same reason as the icon catalogue: the export builders use it,
 * and the export builders now run on the server too.
 */
import type { DesignVariable, TokenLibrary } from '../domain/types';
import { findCollection } from './derive';

/**
 * One global typeface, held as a single Scale primitive that the Semantic role
 * `font-family/default` aliases — the same primitive/role split the colour ramps and the type
 * scale use, so text styles bind to the consumable tier like every other style.
 *
 * It is what makes the font *global*: six text styles reading one variable, rather than the same
 * string typed six times.
 */

export const FONT_FAMILY_VARIABLE = 'font-family/sans';

/**
 * Typefaces to pick from, all of them Google Fonts — which means Figma has them without an
 * upload, and every one is under the SIL Open Font License or Apache 2.0, so a product can ship
 * with it commercially without a licence to buy.
 *
 * The names are spelled as Google and Figma spell them, which is the only spelling that works:
 * Figma matches a family by exact string and a near miss resolves to nothing at all, silently.
 * That is not a hypothetical — this library shipped headings asking for "Semi Bold" when Poppins
 * calls it "SemiBold", and every heading quietly kept the typeface it already had.
 *
 * Grouped because a flat list of thirty is worse to use than a list of twelve was.
 */
export interface FontFamilyGroup {
  id: 'ui' | 'cjk';
  families: readonly string[];
}

export const FONT_FAMILY_GROUPS: readonly FontFamilyGroup[] = [
  {
    id: 'ui',
    families: [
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
      // Adobe's family was renamed upstream: Google Fonts publishes it as Source Sans 3 now.
      // Both are kept, because a file already set to the old name should not break on sync.
      'Source Sans Pro',
      'Source Sans 3',
      'Noto Sans',
      'Figtree',
      'Manrope',
      'Plus Jakarta Sans',
      'Outfit',
      'Nunito Sans',
      'Rubik',
      'Karla',
      'Public Sans',
      'Lexend',
      'Sora',
      'Urbanist',
      'Archivo',
      'Barlow',
      'Mulish',
      'Red Hat Display'
    ]
  },
  {
    // The list had no CJK face at all, so a Chinese or Japanese product had to type one in. Noto
    // is the family with full coverage across all four scripts and one consistent design, and
    // Google ships every weight of it.
    id: 'cjk',
    families: ['Noto Sans SC', 'Noto Sans TC', 'Noto Sans HK', 'Noto Sans JP', 'Noto Sans KR']
  }
] as const;

export const FONT_FAMILY_OPTIONS: readonly string[] = FONT_FAMILY_GROUPS.flatMap((group) => group.families);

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
