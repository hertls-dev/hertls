import type { TokenLibrary } from '../domain/types';
import type { FigmaExportFile } from './figmaDtcg';
import {
  deriveIconLibrary,
  findIconSet,
  findIconWeight,
  ICON_SETS,
  iconFamilyVariable,
  loadIconGlyphs
} from '../features/variables/IconLibraryEditor';

/**
 * The icon sets, as their own export file.
 *
 * It carries *every* set the studio knows, not only the adopted ones, and marks which are which.
 * Whether a page of icon components gets built is an import-time decision — it costs thousands of
 * nodes, and the person standing in the Figma file is the one who should be making it. Exporting
 * only the adopted sets would take that choice away before they ever see the dialog.
 *
 * It also travels alone: `icons.json` needs no manifest, because it creates a page rather than
 * variables. Choosing an icon set after the system is already in Figma is the ordinary case.
 *
 * What it carries is glyph data — a name and the codepoint that draws it. The plugin renders each
 * one as a text node in the set's family, which is the whole reason both shipped sets are icon
 * *fonts*: an SVG bundle could neither travel as a Figma variable nor be drawn from a codepoint.
 */

export const ICONS_EXPORT_FILENAME = 'icons.json';

/** The page the import builds. Named here so the studio and the plugin cannot disagree. */
export const ICONS_PAGE = 'Icons Library';

export interface IconsExportSet {
  id: string;
  name: string;
  family: string;
  weight: string;
  package: string;
  version: string;
  license: string;
  repository: string;
  /** Whether the studio adopted this set. The plugin pre-ticks it on that basis. */
  selected: boolean;
  /** The Scale primitive holding this family, present only for an adopted set. */
  familyVariable: string | null;
  icons: Array<{ name: string; codepoint: string }>;
}

export interface FigmaIconsExport {
  format: 'hertls.figma-icons/1';
  page: string;
  sets: IconsExportSet[];
}

export async function buildIconsExport(library: TokenLibrary): Promise<FigmaIconsExport> {
  const adopted = new Map(deriveIconLibrary(library).map((choice) => [choice.set, choice]));

  return {
    format: 'hertls.figma-icons/1',
    page: ICONS_PAGE,
    sets: await Promise.all(
      ICON_SETS.map(async (candidate) => {
        const set = findIconSet(candidate.id);
        const choice = adopted.get(set.id);
        // An unadopted set still needs a family to be drawn in, so it falls back to the weight the
        // set itself calls default rather than to nothing.
        const weight = findIconWeight(set, choice?.weight ?? set.defaultWeight);
        const glyphs = await loadIconGlyphs(set.id);

        return {
          id: set.id,
          name: set.name,
          family: weight.family,
          weight: weight.label,
          package: set.package,
          version: set.version,
          license: set.license,
          repository: set.repository,
          selected: Boolean(choice),
          familyVariable: choice ? iconFamilyVariable(set.id) : null,
          icons: Object.keys(glyphs)
            .sort()
            .map((name) => ({ name, codepoint: glyphs[name] }))
        };
      })
    )
  };
}

export async function createIconsExportFile(library: TokenLibrary): Promise<FigmaExportFile> {
  const data = await buildIconsExport(library);
  return { filename: ICONS_EXPORT_FILENAME, data: data as unknown as Record<string, unknown> };
}
