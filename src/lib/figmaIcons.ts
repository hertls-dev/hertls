import type { TokenLibrary } from '../domain/types';
import type { FigmaExportFile } from './figmaDtcg';
import {
  deriveIconLibrary,
  findIconSet,
  findIconWeight,
  ICON_SETS,
  iconFamilyVariable,
  type IconArtwork
} from './iconCatalog';

/**
 * How the artwork is reached, passed in rather than imported.
 *
 * In the browser it is `loadIconArtwork`, which is built on `import.meta.glob` so each set and
 * weight stays its own chunk. On the server there is no Vite and no glob, and the 4.3MB of
 * artwork cannot live in a Worker bundle at all — it is fetched. Neither side can use the other's
 * answer, so neither side is written into this module.
 */
export type LoadIconArtwork = (setId: string, weightId: string) => Promise<IconArtwork>;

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
 * What it carries is geometry — the markup inside each icon's `<svg>`, plus the wrapper attributes
 * that make it draw. Vectors rather than glyphs, so the page builds on any machine: asking a
 * designer to install two fonts before they can see an icon is a setup step that will be skipped,
 * and skipping it produced an empty page and a warning rather than icons.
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
  /**
   * Where the geometry came from. Phosphor ships its artwork in `@phosphor-icons/core` and its
   * font in `@phosphor-icons/web`; reporting one version for both would misstate provenance.
   */
  artworkPackage: string;
  artworkVersion: string;
  /** Attributes for the `<svg>` the plugin wraps each icon's markup in. */
  svgAttributes: string;
  icons: Array<{ name: string; markup: string }>;
}

export interface FigmaIconsExport {
  format: 'hertls.figma-icons/1';
  page: string;
  sets: IconsExportSet[];
}

/**
 * Figma needs the attributes the source `<svg>` carried, not just its children: Lucide's shapes are
 * strokes with no fill, and handing `createNodeFromSvg` bare paths would draw nothing at all.
 */
function svgAttributesFor(artwork: { viewBox: string; render: string; strokeWidth?: number }): string {
  if (artwork.render === 'stroke') {
    return [
      `viewBox="${artwork.viewBox}"`,
      'fill="none"',
      'stroke="#000000"',
      `stroke-width="${artwork.strokeWidth ?? 2}"`,
      'stroke-linecap="round"',
      'stroke-linejoin="round"'
    ].join(' ');
  }
  return `viewBox="${artwork.viewBox}" fill="#000000"`;
}

export async function buildIconsExport(library: TokenLibrary, loadArtwork: LoadIconArtwork): Promise<FigmaIconsExport> {
  const adopted = new Map(deriveIconLibrary(library).map((choice) => [choice.set, choice]));

  return {
    format: 'hertls.figma-icons/1',
    page: ICONS_PAGE,
    sets: await Promise.all(
      ICON_SETS.map(async (candidate) => {
        const set = findIconSet(candidate.id);
        const choice = adopted.get(set.id);
        // An unadopted set still needs a weight to be drawn at, so it falls back to the one the
        // set itself calls default rather than to nothing.
        const weight = findIconWeight(set, choice?.weight ?? set.defaultWeight);
        const artwork = await loadArtwork(set.id, weight.id);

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
          artworkPackage: artwork.package,
          artworkVersion: artwork.version,
          svgAttributes: svgAttributesFor(artwork),
          icons: Object.keys(artwork.icons)
            .sort()
            .map((name) => ({ name, markup: artwork.icons[name] }))
        };
      })
    )
  };
}

export async function createIconsExportFile(library: TokenLibrary, loadArtwork: LoadIconArtwork): Promise<FigmaExportFile> {
  const data = await buildIconsExport(library, loadArtwork);
  return { filename: ICONS_EXPORT_FILENAME, data: data as unknown as Record<string, unknown> };
}
