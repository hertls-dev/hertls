import type {
  DesignVariable,
  RgbaColor,
  TokenLibrary,
  VariableCollection,
  VariableMode,
  VariableModeValue
} from '../domain/types';
import { channelToHex, isRgbaColor } from './color';
import { formatOklch, rgbToOklch } from './oklch';

/**
 * Targets the DTCG dialect that Figma variable-import plugins actually parse
 * (reference implementation: microsoft/figma-variables-import).
 *
 * Differences from Figma's own *export* dump in mds-export/ — which is export-only
 * and is rejected on import:
 *   - colors are hex strings, not { colorSpace, components, alpha, hex } objects
 *   - scopes live under $extensions["com.figma"].scopes, not a flat "com.figma.scopes" key
 *   - collections and modes come from manifest.json, not $extensions["com.figma.modeName"]
 * Aliases stay dot paths and resolve across every file listed in the manifest.
 */

export interface FigmaExportFile {
  filename: string;
  data: Record<string, unknown>;
}

type DtcgType = 'color' | 'number' | 'string' | 'boolean';

interface DtcgLeaf {
  $type: DtcgType;
  $value: unknown;
  $description?: string;
  $extensions?: Record<string, unknown>;
}

type DtcgNode = DtcgLeaf | { [segment: string]: DtcgNode };

export interface FigmaImportManifest {
  name: string;
  collections: Record<string, { modes: Record<string, string[]>; hiddenFromPublishing: boolean }>;
}

function toDtcgType(resolvedType: DesignVariable['resolvedType']): DtcgType {
  switch (resolvedType) {
    case 'COLOR':
      return 'color';
    case 'FLOAT':
      return 'number';
    case 'BOOLEAN':
      return 'boolean';
    default:
      return 'string';
  }
}

/** #RRGGBB, or #RRGGBBAA when the colour is not fully opaque. */
export function toHexColorValue(color: RgbaColor): string {
  const rgb = `#${channelToHex(color.r)}${channelToHex(color.g)}${channelToHex(color.b)}`;
  return color.a < 1 ? `${rgb}${channelToHex(color.a)}` : rgb;
}

/** Aliases are dot paths; the importer maps dots back to Figma's `/` separators. */
function toAliasReference(variableName: string): string {
  return `{${variableName.split('/').join('.')}}`;
}

function toDtcgValue(value: VariableModeValue): unknown {
  if (isRgbaColor(value)) return toHexColorValue(value);
  if (typeof value === 'object' && value !== null && 'type' in value) return toAliasReference(value.variableName);
  return value;
}

function toLeaf(variable: DesignVariable, value: VariableModeValue): DtcgLeaf {
  const leaf: DtcgLeaf = { $type: toDtcgType(variable.resolvedType), $value: toDtcgValue(value) };

  if (variable.description) {
    leaf.$description = variable.description;
  }

  const extensions: Record<string, unknown> = {};
  if (variable.scopes.length > 0) {
    // Nested object shape — the importer reads $extensions["com.figma"].scopes.
    extensions['com.figma'] = { scopes: variable.scopes };
  }
  // The importer needs hex, so that is what `$value` stays. The OKLCH reading rides alongside
  // it: it is the space the value was authored in, and without it a bundle that goes out and
  // comes back has lost the only notation the scale is legible in.
  if (isRgbaColor(value)) {
    extensions.oklch = formatOklch(rgbToOklch(value));
  }

  const web = variable.codeSyntax?.find((entry) => entry.platform === 'WEB');
  if (web) {
    extensions.codeSyntax = web.value;
    extensions.codeSyntaxPlatform = 'WEB';
  }
  if (Object.keys(extensions).length > 0) {
    leaf.$extensions = extensions;
  }

  return leaf;
}

function insertLeaf(root: Record<string, DtcgNode>, path: string[], leaf: DtcgLeaf): void {
  let node = root;
  for (const segment of path.slice(0, -1)) {
    const next = node[segment];
    if (next === undefined || '$value' in next) {
      const created: Record<string, DtcgNode> = {};
      node[segment] = created as DtcgNode;
      node = created;
      continue;
    }
    node = next as Record<string, DtcgNode>;
  }
  node[path[path.length - 1]] = leaf;
}

export function buildVariableModeExport(collection: VariableCollection, mode: VariableMode): Record<string, unknown> {
  const root: Record<string, DtcgNode> = {};

  for (const variable of collection.variables) {
    const value = variable.valuesByMode[mode.id];
    if (value === undefined) continue;
    insertLeaf(root, variable.name.split('/'), toLeaf(variable, value));
  }

  return root;
}

export function toFileSlug(value: string): string {
  return value
    .replace(/^\d+\.\s*/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function toExportFilename(collection: VariableCollection, mode: VariableMode): string {
  const collectionSlug = toFileSlug(collection.name);
  if (collection.modes.length <= 1) return `${collectionSlug}.json`;
  return `${collectionSlug}.${toFileSlug(mode.name)}.json`;
}

export function buildImportManifest(library: TokenLibrary): FigmaImportManifest {
  const collections: FigmaImportManifest['collections'] = {};

  for (const collection of [...library.variables.collections].sort((a, b) => a.sortOrder - b.sortOrder)) {
    collections[collection.name] = {
      modes: Object.fromEntries(collection.modes.map((mode) => [mode.name, [toExportFilename(collection, mode)]])),
      // Primitives are an implementation tier: consumers alias Semantic and Component, so the
      // spec keeps Theme and Scale out of the published library. Third-party importers ignore
      // the extra key; the bundled plugin reads it.
      hiddenFromPublishing:
        library.variables.creationPolicy.primitivesHiddenFromPublishing &&
        (collection.role === 'THEME' || collection.role === 'SCALE')
    };
  }

  return { name: library.meta.name, collections };
}

/** Variables only — right-panel Styles are not part of the import flow. */
export function createFigmaExportFiles(library: TokenLibrary): FigmaExportFile[] {
  const files: FigmaExportFile[] = [{ filename: 'manifest.json', data: buildImportManifest(library) as unknown as Record<string, unknown> }];

  for (const collection of [...library.variables.collections].sort((a, b) => a.sortOrder - b.sortOrder)) {
    for (const mode of collection.modes) {
      files.push({ filename: toExportFilename(collection, mode), data: buildVariableModeExport(collection, mode) });
    }
  }

  return files;
}
