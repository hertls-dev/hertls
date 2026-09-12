import type { RgbaColor, TokenLibrary } from '../domain/types';
import type { FigmaExportFile } from './figmaDtcg';
import { toHexColorValue } from './figmaDtcg';

/**
 * Styles are not variables, and DTCG has no vocabulary for a paint, text, effect or grid style —
 * so they travel in their own file rather than being bent into the token tree. Third-party DTCG
 * importers never see it; the bundled plugin picks it up by name.
 *
 * The file carries the style definitions *and* the bindings, because a paint style's whole value
 * is the variable it points at: exporting the styles without the bindings would ship 17 empty
 * swatches.
 */

export const STYLES_EXPORT_FILENAME = 'styles.json';

interface StyleBindingExport {
  styleKind: string;
  styleName: string;
  property: string;
  collection: string;
  variable: string;
}

export interface FigmaStylesExport {
  format: 'hertls.figma-styles/1';
  name: string;
  paint: Array<{ name: string; description?: string; color?: string }>;
  text: Array<{
    name: string;
    description?: string;
    fontFamily: string;
    fontStyle: string;
    fontSize: number;
    lineHeight: number;
    letterSpacing?: number;
  }>;
  effect: Array<{
    name: string;
    description?: string;
    effect: {
      type: string;
      color?: string;
      offset?: { x: number; y: number };
      radius: number;
      spread?: number;
    };
  }>;
  grid: Array<{
    name: string;
    description?: string;
    layoutGrid: {
      pattern: string;
      count?: number;
      gutterSize?: number;
      sectionSize?: number;
      alignment?: string;
      offset?: number;
    };
  }>;
  bindings: StyleBindingExport[];
}

function toHex(color: RgbaColor | undefined): string | undefined {
  return color ? toHexColorValue(color) : undefined;
}

/** Drops keys whose value is undefined so the emitted JSON has no null holes. */
function compact<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}

export function buildStylesExport(library: TokenLibrary): FigmaStylesExport {
  return {
    format: 'hertls.figma-styles/1',
    name: library.meta.name,
    paint: library.styles.paint.map((style) =>
      compact({ name: style.name, description: style.description, color: toHex(style.color) })
    ),
    text: library.styles.text.map((style) =>
      compact({
        name: style.name,
        description: style.description,
        fontFamily: style.fontFamily,
        fontStyle: style.fontStyle,
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        letterSpacing: style.letterSpacing
      })
    ),
    effect: library.styles.effect.map((style) => ({
      ...compact({ name: style.name, description: style.description }),
      effect: compact({
        type: style.effect.type,
        color: toHex(style.effect.color),
        offset: style.effect.offset,
        radius: style.effect.radius,
        spread: style.effect.spread
      })
    })),
    grid: library.styles.grid.map((style) => ({
      ...compact({ name: style.name, description: style.description }),
      layoutGrid: compact({
        pattern: style.layoutGrid.pattern,
        count: style.layoutGrid.count,
        gutterSize: style.layoutGrid.gutterSize,
        sectionSize: style.layoutGrid.sectionSize,
        alignment: style.layoutGrid.alignment,
        offset: style.layoutGrid.offset
      })
    })),
    bindings: library.bindings.map((binding) => ({
      styleKind: binding.styleKind,
      styleName: binding.styleName,
      property: binding.property,
      collection: binding.collectionName,
      variable: binding.variableName
    }))
  } as FigmaStylesExport;
}

export function createStylesExportFile(library: TokenLibrary): FigmaExportFile {
  return { filename: STYLES_EXPORT_FILENAME, data: buildStylesExport(library) as unknown as Record<string, unknown> };
}
