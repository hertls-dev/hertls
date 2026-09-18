import type {
  DesignVariable,
  FigmaStyleKind,
  FigmaVariableResolvedType,
  FigmaVariableScope,
  GridStyleDefinition,
  PaintStyleDefinition,
  RgbaColor,
  StyleVariableBinding,
  StylesModule,
  TextStyleDefinition,
  EffectStyleDefinition,
  TokenLibrary,
  VariableCollection,
  VariableCollectionRole,
  VariableModeValue
} from '../domain/types';
import { sampleLibrary } from '../domain/sampleLibrary';
import { parseColorInput } from './oklch';

type JsonObject = Record<string, unknown>;

export interface FigmaBundleModeSummary {
  name: string;
  fileName: string;
  variableCount: number;
}

export interface FigmaBundleCollectionSummary {
  name: string;
  hiddenFromPublishing: boolean;
  modes: FigmaBundleModeSummary[];
}

export interface FigmaBundleSummary {
  name: string;
  files: string[];
  collections: FigmaBundleCollectionSummary[];
  variableCount: number;
  styleCount: number;
  bindingCount: number;
  componentSetCount: number;
  iconSetCount: number;
  fontFamily: string | null;
  primaryColor: string | null;
  warnings: string[];
}

export interface ImportedFigmaBundle {
  library: TokenLibrary;
  summary: FigmaBundleSummary;
}

interface FigmaBundlePayloads {
  files: Record<string, unknown>;
  fileNames: string[];
}

interface ManifestCollection extends JsonObject {
  modes?: Record<string, string[]>;
  hiddenFromPublishing?: boolean;
}

interface DtcgToken {
  $type?: unknown;
  $value?: unknown;
  $description?: unknown;
  $extensions?: unknown;
}

const ROLE_BY_COLLECTION: Record<string, VariableCollectionRole> = {
  Theme: 'THEME',
  Scale: 'SCALE',
  Semantic: 'SEMANTIC',
  Brand: 'BRAND',
  Component: 'COMPONENT'
};

const VALID_SCOPES = new Set<FigmaVariableScope>([
  'ALL_SCOPES', 'TEXT_CONTENT', 'CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP', 'ALL_FILLS',
  'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'STROKE_FLOAT', 'EFFECT_FLOAT',
  'EFFECT_COLOR', 'OPACITY', 'FONT_FAMILY', 'FONT_STYLE', 'FONT_WEIGHT', 'FONT_SIZE',
  'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT'
]);

const COLLECTION_ORDER = ['Theme', 'Scale', 'Semantic', 'Brand', 'Component'];

function objectValue(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {};
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mode';
}

function uniqueId(prefix: string, value: string): string {
  return `${prefix}-${slug(value)}`;
}

function isToken(value: unknown): value is DtcgToken {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) && '$value' in value);
}

function flattenTokens(node: unknown, prefix: string[] = []): Array<{ name: string; token: DtcgToken }> {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return [];
  const object = node as JsonObject;
  if (isToken(object)) return [{ name: prefix.join('/'), token: object }];

  return Object.entries(object).flatMap(([key, child]) => flattenTokens(child, [...prefix, key]));
}

function resolvedTypeOf(type: unknown, value: unknown): FigmaVariableResolvedType {
  if (type === 'color') return 'COLOR';
  if (type === 'number') return 'FLOAT';
  if (type === 'boolean') return 'BOOLEAN';
  if (typeof value === 'number') return 'FLOAT';
  if (typeof value === 'boolean') return 'BOOLEAN';
  return 'STRING';
}

function colorWithAlpha(value: string): RgbaColor | null {
  const clean = value.trim().replace(/^#/, '');
  if (!/^[0-9a-f]{8}$/i.test(clean)) return parseColorInput(value);
  const color = parseColorInput(`#${clean.slice(0, 6)}`);
  return color ? { ...color, a: parseInt(clean.slice(6), 16) / 255 } : null;
}

function valueForVariable(value: unknown, resolvedType: FigmaVariableResolvedType): VariableModeValue | undefined {
  if (typeof value === 'string' && value.startsWith('{') && value.endsWith('}')) {
    return { type: 'VARIABLE_ALIAS', collectionName: '', variableName: value.slice(1, -1).replace(/\./g, '/') };
  }
  if (resolvedType === 'COLOR' && typeof value === 'string') return colorWithAlpha(value) ?? value;
  if (resolvedType === 'FLOAT' && typeof value === 'number') return value;
  if (resolvedType === 'BOOLEAN' && typeof value === 'boolean') return value;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return undefined;
}

function scopesAndSyntax(token: DtcgToken, variableName: string): { scopes: FigmaVariableScope[]; syntax?: { platform: 'WEB'; value: string }[] } {
  const extensions = objectValue(token.$extensions);
  const figma = objectValue(extensions['com.figma']);
  const scopes = Array.isArray(figma.scopes)
    ? figma.scopes.filter((scope): scope is FigmaVariableScope => typeof scope === 'string' && VALID_SCOPES.has(scope as FigmaVariableScope))
    : [];
  const codeSyntax = stringValue(extensions.codeSyntax);
  const codeSyntaxPlatform = stringValue(extensions.codeSyntaxPlatform);
  const syntax = codeSyntax && (!codeSyntaxPlatform || codeSyntaxPlatform === 'WEB')
    ? [{ platform: 'WEB' as const, value: codeSyntax }]
    : [{ platform: 'WEB' as const, value: `var(--${variableName.replace(/\//g, '-')})` }];
  return { scopes: scopes.length > 0 ? scopes : ['ALL_SCOPES'], syntax };
}

function manifestFor(payloads: FigmaBundlePayloads): { name: string; collections: Record<string, ManifestCollection> } {
  const manifest = objectValue(payloads.files['manifest.json']);
  const collections = objectValue(manifest.collections) as Record<string, ManifestCollection>;
  return { name: stringValue(manifest.name) ?? 'Imported Hertls system', collections };
}

function tokenFileName(collection: string, mode: string, manifestCollection: ManifestCollection): string | null {
  const fileNames = manifestCollection.modes?.[mode];
  if (Array.isArray(fileNames) && typeof fileNames[0] === 'string') return fileNames[0];
  const fallback = `${collection.toLowerCase()}.${mode.toLowerCase()}.json`;
  return fallback;
}

function resolveAliases(collections: VariableCollection[]): void {
  const byName = new Map<string, Array<{ collection: VariableCollection; variable: DesignVariable }>>();
  for (const collection of collections) {
    for (const variable of collection.variables) {
      const entries = byName.get(variable.name) ?? [];
      entries.push({ collection, variable });
      byName.set(variable.name, entries);
    }
  }

  for (const collection of collections) {
    for (const variable of collection.variables) {
      for (const [modeId, value] of Object.entries(variable.valuesByMode)) {
        if (!value || typeof value !== 'object' || !('type' in value) || value.type !== 'VARIABLE_ALIAS') continue;
        const aliasName = value.variableName;
        const candidates = byName.get(aliasName) ?? [];
        const preferred = candidates.find((candidate) => candidate.collection.role !== collection.role) ?? candidates[0];
        if (preferred) {
          variable.valuesByMode[modeId] = {
            type: 'VARIABLE_ALIAS',
            collectionName: preferred.collection.name,
            variableName: preferred.variable.name
          };
        } else {
          delete variable.valuesByMode[modeId];
        }
      }
    }
  }
}

function stylesFromPayload(value: unknown): StylesModule {
  const source = objectValue(value);
  const paint = Array.isArray(source.paint) ? source.paint.map((item, index) => ({
    id: `imported-paint-${index + 1}`,
    kind: 'PAINT' as const,
    name: stringValue(objectValue(item).name) ?? `Imported Paint ${index + 1}`,
    description: stringValue(objectValue(item).description) ?? undefined
  } satisfies PaintStyleDefinition)) : [];
  const text = Array.isArray(source.text) ? source.text.flatMap((item, index) => {
    const object = objectValue(item);
    const fontSize = typeof object.fontSize === 'number' ? object.fontSize : 14;
    const lineHeight = typeof object.lineHeight === 'number' ? object.lineHeight : fontSize * 1.4;
    return [{
      id: `imported-text-${index + 1}`,
      kind: 'TEXT' as const,
      name: stringValue(object.name) ?? `Imported Text ${index + 1}`,
      description: stringValue(object.description) ?? undefined,
      fontFamily: stringValue(object.fontFamily) ?? 'Inter',
      fontStyle: stringValue(object.fontStyle) ?? 'Regular',
      fontSize,
      lineHeight,
      letterSpacing: typeof object.letterSpacing === 'number' ? object.letterSpacing : undefined
    } satisfies TextStyleDefinition];
  }) : [];
  const effect = Array.isArray(source.effect) ? source.effect.flatMap((item, index) => {
    const object = objectValue(item);
    const effect = objectValue(object.effect);
    const effectType = effect.type;
    const type = effectType === 'INNER_SHADOW' || effectType === 'LAYER_BLUR' || effectType === 'BACKGROUND_BLUR'
      ? effectType
      : 'DROP_SHADOW';
    return [{
      id: `imported-effect-${index + 1}`,
      kind: 'EFFECT' as const,
      name: stringValue(object.name) ?? `Imported Effect ${index + 1}`,
      description: stringValue(object.description) ?? undefined,
      effect: {
        type,
        color: typeof effect.color === 'string' ? colorWithAlpha(effect.color) ?? undefined : undefined,
        offset: objectValue(effect.offset) as { x: number; y: number },
        radius: typeof effect.radius === 'number' ? effect.radius : 0,
        spread: typeof effect.spread === 'number' ? effect.spread : undefined
      }
    } satisfies EffectStyleDefinition];
  }) : [];
  const grid = Array.isArray(source.grid) ? source.grid.flatMap((item, index) => {
    const object = objectValue(item);
    const input = objectValue(object.layoutGrid);
    const pattern = input.pattern === 'ROWS' || input.pattern === 'GRID' ? input.pattern : 'COLUMNS';
    const alignment = input.alignment === 'MIN' || input.alignment === 'MAX' || input.alignment === 'CENTER' ? input.alignment : 'STRETCH';
    return [{
      id: `imported-grid-${index + 1}`,
      kind: 'GRID' as const,
      name: stringValue(object.name) ?? `Imported Grid ${index + 1}`,
      description: stringValue(object.description) ?? undefined,
      layoutGrid: {
        pattern,
        count: typeof input.count === 'number' ? input.count : undefined,
        gutterSize: typeof input.gutterSize === 'number' ? input.gutterSize : undefined,
        sectionSize: typeof input.sectionSize === 'number' ? input.sectionSize : undefined,
        alignment,
        offset: typeof input.offset === 'number' ? input.offset : undefined
      }
    } satisfies GridStyleDefinition];
  }) : [];
  return { paint, text, effect, grid };
}

function bindingsFromPayload(value: unknown): StyleVariableBinding[] {
  const bindings = objectValue(value).bindings;
  if (!Array.isArray(bindings)) return [];
  return bindings.flatMap((item, index) => {
    const object = objectValue(item);
    const styleKind = object.styleKind;
    if (styleKind !== 'PAINT' && styleKind !== 'TEXT' && styleKind !== 'EFFECT' && styleKind !== 'GRID') return [];
    const collectionName = stringValue(object.collection) ?? '';
    const variableName = stringValue(object.variable) ?? '';
    return [{
      id: `imported-binding-${index + 1}`,
      styleKind: styleKind as FigmaStyleKind,
      styleName: stringValue(object.styleName) ?? `Imported Style ${index + 1}`,
      property: stringValue(object.property) ?? '',
      collectionName,
      variableName,
      note: stringValue(object.note) ?? undefined
    }];
  });
}

function buildImportedLibrary(payloads: FigmaBundlePayloads, manifest: ReturnType<typeof manifestFor>): TokenLibrary {
  const collections: VariableCollection[] = [];
  const orderedNames = [...COLLECTION_ORDER, ...Object.keys(manifest.collections).filter((name) => !COLLECTION_ORDER.includes(name))];

  for (const [sortIndex, name] of orderedNames.entries()) {
    const definition = manifest.collections[name];
    if (!definition) continue;
    const modes = Object.entries(definition.modes ?? {});
    const modeData = modes.map(([modeName, fileNames]) => {
      const fileName = Array.isArray(fileNames) && typeof fileNames[0] === 'string'
        ? fileNames[0]
        : tokenFileName(name, modeName, definition);
      const tokens = fileName ? flattenTokens(payloads.files[fileName]) : [];
      return { modeName, fileName: fileName ?? `${slug(name)}-${slug(modeName)}.json`, tokens };
    });
    const tokenNames = [...new Set(modeData.flatMap((mode) => mode.tokens.map((item) => item.name)))];
    const variables: DesignVariable[] = tokenNames.map((variableName) => {
      const first = modeData.flatMap((mode) => mode.tokens).find((item) => item.name === variableName)?.token ?? {};
      const firstValue = first.$value;
      const resolvedType = resolvedTypeOf(first.$type, firstValue);
      const { scopes, syntax } = scopesAndSyntax(first, variableName);
      const valuesByMode: Record<string, VariableModeValue> = {};
      for (const mode of modeData) {
        const token = mode.tokens.find((item) => item.name === variableName)?.token;
        const parsed = token ? valueForVariable(token.$value, resolvedType) : undefined;
        if (parsed !== undefined) valuesByMode[slug(mode.modeName)] = parsed;
      }
      return {
        id: uniqueId(`imported-${slug(name)}`, variableName),
        name: variableName,
        resolvedType,
        description: stringValue(first.$description) ?? undefined,
        scopes,
        codeSyntax: syntax,
        valuesByMode
      };
    });
    collections.push({
      id: uniqueId('imported-collection', name),
      name,
      role: ROLE_BY_COLLECTION[name] ?? 'COMPONENT',
      sortOrder: sortIndex + 1,
      hiddenFromPublishing: definition.hiddenFromPublishing === true,
      modes: modeData.map((mode) => ({ id: slug(mode.modeName), name: mode.modeName })),
      variables
    });
  }
  resolveAliases(collections);

  const styles = stylesFromPayload(payloads.files['styles.json']);
  return {
    meta: {
      name: manifest.name,
      version: 'figma-imported',
      updatedAt: new Date().toISOString(),
      variableSpecVersion: 'Imported from Figma Bundle'
    },
    variables: {
      ...sampleLibrary.variables,
      collections
    },
    styles,
    bindings: bindingsFromPayload(payloads.files['styles.json'])
  };
}

function countStyles(styles: StylesModule): number {
  return Object.values(styles).reduce((total, list) => total + list.length, 0);
}

function countTokens(collections: VariableCollection[]): number {
  return collections.reduce((total, collection) => total + collection.variables.length, 0);
}

function fontFromLibrary(library: TokenLibrary): string | null {
  for (const collection of library.variables.collections) {
    const variable = collection.variables.find((candidate) => candidate.name === 'font-family/sans');
    const value = variable && Object.values(variable.valuesByMode).find((candidate) => typeof candidate === 'string');
    if (typeof value === 'string') return value;
  }
  return null;
}

function primaryFromLibrary(library: TokenLibrary): string | null {
  for (const collection of library.variables.collections) {
    const variable = collection.variables.find((candidate) => candidate.name === 'color/primary/9');
    const value = variable && Object.values(variable.valuesByMode).find((candidate): candidate is RgbaColor => Boolean(candidate && typeof candidate === 'object' && 'r' in candidate));
    if (value) {
      const channel = (input: number) => Math.round(Math.max(0, Math.min(1, input)) * 255).toString(16).padStart(2, '0');
      return `#${channel(value.r)}${channel(value.g)}${channel(value.b)}`.toUpperCase();
    }
  }
  return null;
}

export function parseFigmaBundlePayloads(payloads: Record<string, unknown>, fileNames = Object.keys(payloads)): ImportedFigmaBundle {
  if (!payloads['manifest.json']) throw new Error('manifest.json is required');
  const normalized: FigmaBundlePayloads = { files: payloads, fileNames };
  const manifest = manifestFor(normalized);
  const library = buildImportedLibrary(normalized, manifest);
  const stylesPayload = objectValue(payloads['styles.json']);
  const componentsPayload = objectValue(payloads['components.json']);
  const iconsPayload = objectValue(payloads['icons.json']);
  const collections = Object.entries(manifest.collections).map(([name, definition]) => ({
    name,
    hiddenFromPublishing: definition.hiddenFromPublishing === true,
    modes: Object.entries(definition.modes ?? {}).map(([modeName, fileNamesForMode]) => {
      const fileName = Array.isArray(fileNamesForMode) && typeof fileNamesForMode[0] === 'string' ? fileNamesForMode[0] : `${slug(name)}.${slug(modeName)}.json`;
      return { name: modeName, fileName, variableCount: flattenTokens(payloads[fileName]).length };
    })
  }));
  const warnings: string[] = [];
  if (!payloads['styles.json']) warnings.push('styles.json is missing; the visual token preview is still available.');
  if (!payloads['components.json']) warnings.push('components.json is missing; component set coverage is unavailable.');
  if (!payloads['icons.json']) warnings.push('icons.json is missing; icon coverage is unavailable.');
  return {
    library,
    summary: {
      name: manifest.name,
      files: fileNames,
      collections,
      variableCount: countTokens(library.variables.collections),
      styleCount: countStyles(library.styles),
      bindingCount: Array.isArray(stylesPayload.bindings) ? stylesPayload.bindings.length : 0,
      componentSetCount: Array.isArray(componentsPayload.sets) ? componentsPayload.sets.length : 0,
      iconSetCount: Array.isArray(iconsPayload.sets) ? iconsPayload.sets.length : 0,
      fontFamily: fontFromLibrary(library),
      primaryColor: primaryFromLibrary(library),
      warnings
    }
  };
}

export async function parseFigmaBundleFiles(files: File[]): Promise<ImportedFigmaBundle> {
  const entries = await Promise.all(files.map(async (file) => [file.name, JSON.parse(await file.text())] as const));
  return parseFigmaBundlePayloads(Object.fromEntries(entries), files.map((file) => file.name));
}
