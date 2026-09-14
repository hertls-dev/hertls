import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import {
  buildImportManifest,
  buildVariableModeExport,
  createFigmaExportFiles,
  toExportFilename,
  toHexColorValue
} from './figmaDtcg';
import { buildSyncedLibrary } from './syncedLibrary';

// Figma rejects anything outside this enum; `PADDING` in particular is not a scope.
const FIGMA_SCOPES = new Set([
  'ALL_SCOPES', 'TEXT_CONTENT', 'CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP', 'ALL_FILLS',
  'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'STROKE_FLOAT', 'EFFECT_FLOAT',
  'EFFECT_COLOR', 'OPACITY', 'FONT_FAMILY', 'FONT_STYLE', 'FONT_WEIGHT', 'FONT_SIZE',
  'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT'
]);

const collections = sampleLibrary.variables.collections;
const semantic = collections.find((collection) => collection.role === 'SEMANTIC')!;
const theme = collections.find((collection) => collection.role === 'THEME')!;
const primitives = collections.find((collection) => collection.role === 'THEME')!;

/** Mirrors microsoft/figma-variables-import: getAllTokens() flattens groups into dot paths. */
function getAllTokens(node: unknown, prefix = '', into: Record<string, Record<string, unknown>> = {}) {
  if (typeof node !== 'object' || node === null) return into;
  const record = node as Record<string, unknown>;
  if ('$value' in record) {
    into[prefix] = record;
    return into;
  }
  for (const [key, value] of Object.entries(record)) {
    if (key.startsWith('$')) continue;
    getAllTokens(value, prefix ? `${prefix}.${key}` : key, into);
  }
  return into;
}

/** Mirrors the importer's jsonColorToFigmaColor(): hex strings only. */
function parsesAsFigmaColor(value: unknown): boolean {
  return typeof value === 'string' && /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value);
}

function isAlias(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('{') && value.endsWith('}');
}

describe('figma DTCG export', () => {
  it('serialises colors as hex strings the importer can parse', () => {
    const tokens = getAllTokens(buildVariableModeExport(primitives, primitives.modes[0]));
    const colors = Object.values(tokens).filter((token) => token.$type === 'color');
    expect(colors.length).toBeGreaterThan(0);
    for (const token of colors) {
      expect(parsesAsFigmaColor(token.$value), JSON.stringify(token.$value)).toBe(true);
    }
  });

  it('appends an alpha pair only when the colour is translucent', () => {
    expect(toHexColorValue({ r: 1, g: 0, b: 0, a: 1 })).toBe('#ff0000');
    expect(toHexColorValue({ r: 1, g: 0, b: 0, a: 0.5 })).toBe('#ff000080');
  });

  it('nests scopes under $extensions["com.figma"], not a flat key', () => {
    const tokens = getAllTokens(buildVariableModeExport(semantic, semantic.modes[0]));
    const scoped = Object.values(tokens).find((token) => token.$extensions);
    const extensions = scoped?.$extensions as Record<string, unknown>;
    expect(extensions['com.figma.scopes']).toBeUndefined();
    expect((extensions['com.figma'] as { scopes: string[] }).scopes.length).toBeGreaterThan(0);
  });

  it('carries description and web code syntax through', () => {
    const tokens = getAllTokens(buildVariableModeExport(semantic, semantic.modes[0]));
    const token = tokens['color.surface.default'];
    expect(token.$description).toBeTruthy();
    const extensions = token.$extensions as Record<string, unknown>;
    expect(extensions.codeSyntaxPlatform).toBe('WEB');
    expect(typeof extensions.codeSyntax).toBe('string');
  });

  it('carries the OKLCH reading beside the hex, without displacing it', () => {
    const tokens = getAllTokens(buildVariableModeExport(theme, theme.modes[0]));
    const token = Object.values(tokens).find((candidate) => candidate.$type === 'color' && typeof candidate.$value === 'string' && (candidate.$value as string).startsWith('#'))!;
    // The importer reads $value; it would reject an oklch() string there.
    expect(token.$value).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
    expect((token.$extensions as Record<string, unknown>).oklch).toMatch(/^oklch\(/);
  });

  it('groups tokens by name segment so dots map back to Figma slashes', () => {
    const tokens = getAllTokens(buildVariableModeExport(semantic, semantic.modes[0]));
    expect(Object.keys(tokens)).toContain('color.surface.default');
  });

  it('lists every collection, mode and file in the manifest', () => {
    const manifest = buildImportManifest(sampleLibrary);
    const files = createFigmaExportFiles(sampleLibrary);
    const emitted = new Set(files.map((file) => file.filename));

    expect(Object.keys(manifest.collections)).toEqual(
      [...collections].sort((a, b) => a.sortOrder - b.sortOrder).map((collection) => collection.name)
    );
    for (const [collectionName, collection] of Object.entries(manifest.collections)) {
      const source = collections.find((candidate) => candidate.name === collectionName)!;
      expect(Object.keys(collection.modes)).toEqual(source.modes.map((mode) => mode.name));
      for (const filenames of Object.values(collection.modes)) {
        for (const filename of filenames) expect(emitted.has(filename)).toBe(true);
      }
    }
  });

  it('emits manifest.json first and no styles file', () => {
    const files = createFigmaExportFiles(sampleLibrary);
    expect(files[0].filename).toBe('manifest.json');
    expect(files.map((file) => file.filename)).not.toContain('styles.json');
    expect(new Set(files.map((file) => file.filename)).size).toBe(files.length);
  });

  it('drops the mode suffix for single-mode collections', () => {
    expect(toExportFilename(primitives, primitives.modes[0])).toBe('theme.light.json');
    expect(toExportFilename(semantic, semantic.modes[0])).toBe('semantic.light.json');
  });

  it('resolves every alias against the union of all exported files', () => {
    const files = createFigmaExportFiles(sampleLibrary).filter((file) => file.filename !== 'manifest.json');
    const all: Record<string, Record<string, unknown>> = {};
    for (const file of files) getAllTokens(file.data, '', all);

    const unresolved = Object.entries(all)
      .filter(([, token]) => isAlias(token.$value))
      .map(([name, token]) => ({ name, target: (token.$value as string).slice(1, -1) }))
      .filter((entry) => !(entry.target in all));

    expect(unresolved).toEqual([]);
  });

  it('never emits a value the importer would reject', () => {
    const files = createFigmaExportFiles(sampleLibrary).filter((file) => file.filename !== 'manifest.json');
    for (const file of files) {
      for (const [name, token] of Object.entries(getAllTokens(file.data))) {
        if (isAlias(token.$value)) continue;
        const label = `${file.filename}:${name}`;
        if (token.$type === 'color') expect(parsesAsFigmaColor(token.$value), label).toBe(true);
        if (token.$type === 'number') expect(typeof token.$value, label).toBe('number');
        if (token.$type === 'string') expect(typeof token.$value, label).toBe('string');
      }
    }
  });
  it('uses only scopes Figma accepts', () => {
    for (const collection of collections) {
      for (const variable of collection.variables) {
        for (const scope of variable.scopes) {
          expect(FIGMA_SCOPES.has(scope), `${variable.name}: ${scope}`).toBe(true);
        }
      }
    }
  });

  it('never reuses one variable name across collections', () => {
    // The importer keys variables by name globally, so a duplicate name silently lands
    // in whichever collection got there first — and can alias itself into a cycle.
    const owners = new Map<string, string>();
    const collisions: string[] = [];
    for (const collection of collections) {
      for (const variable of collection.variables) {
        const previous = owners.get(variable.name);
        if (previous && previous !== collection.name) {
          collisions.push(`${variable.name}: ${previous} vs ${collection.name}`);
        }
        owners.set(variable.name, collection.name);
      }
    }
    expect(collisions).toEqual([]);
  });
});

describe('fully synced library', () => {
  const synced = buildSyncedLibrary(sampleLibrary);
  const syncedCollections = synced.variables.collections;
  const allNames = new Set(syncedCollections.flatMap((collection) => collection.variables.map((v) => v.name)));

  it('resolves every alias after all three panels sync', () => {
    const dangling: string[] = [];
    for (const collection of syncedCollections) {
      for (const variable of collection.variables) {
        for (const value of Object.values(variable.valuesByMode)) {
          if (typeof value === 'object' && value !== null && 'type' in value) {
            const target = (value as { variableName: string }).variableName;
            if (!allNames.has(target)) dangling.push(`${variable.name} -> ${target}`);
          }
        }
      }
    }
    expect(dangling).toEqual([]);
  });

  it('keeps variable names unique across collections after sync', () => {
    const owners = new Map<string, string>();
    const collisions: string[] = [];
    for (const collection of syncedCollections) {
      for (const variable of collection.variables) {
        const previous = owners.get(variable.name);
        if (previous && previous !== collection.name) collisions.push(`${variable.name}: ${previous} vs ${collection.name}`);
        owners.set(variable.name, collection.name);
      }
    }
    expect(collisions).toEqual([]);
  });

  it('gives every synced variable an explicit, valid scope', () => {
    for (const collection of syncedCollections) {
      for (const variable of collection.variables) {
        expect(variable.scopes.length, variable.name).toBeGreaterThan(0);
        for (const scope of variable.scopes) expect(FIGMA_SCOPES.has(scope), `${variable.name}: ${scope}`).toBe(true);
      }
    }
  });
});
