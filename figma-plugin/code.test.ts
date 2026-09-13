import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../src/domain/sampleLibrary';
import { buildSyncedLibrary } from '../src/lib/syncedLibrary';
import { createFigmaExportFiles } from '../src/lib/figmaDtcg';
import { createStylesExportFile } from '../src/lib/figmaStyles';
import { createComponentsExportFile } from '../src/lib/figmaComponents';
import { createIconsExportFile, ICONS_PAGE } from '../src/lib/figmaIcons';
import { iconCount } from '../src/features/variables/IconLibraryEditor';
import type { TokenLibrary } from '../src/domain/types';

/**
 * The plugin runs inside Figma, so the only way to test it here is to run `code.js` against a
 * stand-in for the Variables API. The stub is deliberately strict — it throws on a stale mode id,
 * a colour that is not an {r,g,b,a}, a NaN number — so a malformed write fails here rather than
 * silently producing a wrong variable in the design file.
 */

const PLUGIN_SOURCE = fileURLToPath(new URL('./code.js', import.meta.url));

/** Expectations derive from the library rather than hardcoded counts, so adding a style or a
 * binding upstream does not quietly turn these into assertions about nothing. */
const LIBRARY = buildSyncedLibrary(sampleLibrary);

interface StubMode {
  modeId: string;
  name: string;
}

interface StubCollection {
  id: string;
  name: string;
  modes: StubMode[];
  renameMode(modeId: string, next: string): void;
  addMode(next: string): string;
}

interface StubVariable {
  id: string;
  name: string;
  resolvedType: string;
  variableCollectionId: string;
  description: string;
  scopes: string[];
  hiddenFromPublishing: boolean;
  codeSyntax: Record<string, string>;
  valuesByMode: Record<string, unknown>;
  setVariableCodeSyntax(platform: string, value: string): void;
  setValueForMode(modeId: string, value: unknown): void;
}

interface StubPaint {
  type: string;
  color?: { r: number; g: number; b: number; a?: number };
  boundVariables?: Record<string, { type: 'VARIABLE_ALIAS'; id: string }>;
}

interface StubEffect {
  type: string;
  radius: number;
  color?: { r: number; g: number; b: number; a?: number };
  offset?: { x: number; y: number };
  spread?: number;
  visible?: boolean;
  blendMode?: string;
  boundVariables?: Record<string, { type: 'VARIABLE_ALIAS'; id: string }>;
}

interface StubGrid {
  pattern: string;
  alignment?: string;
  count?: number;
  gutterSize?: number;
  sectionSize?: number;
  offset?: number;
  visible?: boolean;
}

interface StubStyle {
  kind: 'PAINT' | 'TEXT' | 'EFFECT' | 'GRID';
  name: string;
  description: string;
  paints?: StubPaint[];
  effects?: StubEffect[];
  layoutGrids?: StubGrid[];
  fontName?: { family: string; style: string };
  fontSize?: number;
  lineHeight?: { value: number; unit: string };
  letterSpacing?: { value: number; unit: string };
  boundVariables?: Record<string, { type: 'VARIABLE_ALIAS'; id: string }>;
  setBoundVariable(field: string, variable: StubVariable): void;
}

interface StubNode {
  id: string;
  type: 'FRAME' | 'TEXT' | 'COMPONENT' | 'COMPONENT_SET' | 'PAGE';
  name: string;
  description?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  parent: StubNode | null;
  children: StubNode[];
  layoutMode: string;
  primaryAxisAlignItems: string;
  counterAxisAlignItems: string;
  clipsContent: boolean;
  layoutSizingHorizontal?: string;
  layoutSizingVertical?: string;
  fills: StubPaint[];
  strokes: StubPaint[];
  strokeWeight: number;
  dashPattern: number[];
  characters?: string;
  fontName?: { family: string; style: string };
  componentPropertyReferences?: Record<string, string>;
  componentProperties?: Record<string, { type: string; defaultValue: string | boolean }>;
  boundFields: Record<string, string>;
  appendChild(child: StubNode): void;
  remove(): void;
  resize(width: number, height: number): void;
  setBoundVariable(field: string, variable: StubVariable): void;
  addComponentProperty(name: string, type: string, defaultValue: string | boolean): string;
  findChildren(predicate: (node: StubNode) => boolean): StubNode[];
  loadAsync(): Promise<void>;
}

interface PluginMessage {
  type: 'progress' | 'done' | 'error';
  message?: string;
  log?: string[];
  warnings?: string[];
}

/** The only alias shape the plugin produces, and the only one the stub accepts. */
interface StubAlias {
  type: 'VARIABLE_ALIAS';
  id: string;
}

function asAlias(value: unknown): StubAlias | null {
  return typeof value === 'object' && value !== null && (value as StubAlias).type === 'VARIABLE_ALIAS'
    ? (value as StubAlias)
    : null;
}

async function buildBundleWithIcons(library = LIBRARY) {
  const bundle = buildBundle(library);
  const icons = await createIconsExportFile(library);
  return { manifest: bundle.manifest, files: { ...bundle.files, [icons.filename]: icons.data } };
}

function buildBundle(library = LIBRARY) {
  const files: Record<string, unknown> = {};
  let manifest: unknown = null;
  for (const file of [
    ...createFigmaExportFiles(library),
    createStylesExportFile(library),
    createComponentsExportFile(library)
  ]) {
    if (file.filename === 'manifest.json') manifest = file.data;
    else files[file.filename] = file.data;
  }
  return { manifest, files };
}

function createStub({
  modeLimit = 99,
  missingFonts = false,
  // Phosphor is in the default inventory because the bundle now ships an icon-font family:
  // the ordinary case is a designer who installed it, and the case where they have not is its
  // own test rather than the baseline every other test has to work around.
  availableFonts = ['Inter', 'Poppins', 'Phosphor']
}: { modeLimit?: number; missingFonts?: boolean; availableFonts?: string[] } = {}) {
  let uid = 0;
  const collections: StubCollection[] = [];
  const variables: StubVariable[] = [];
  const messages: PluginMessage[] = [];
  const styles: StubStyle[] = [];
  /** Figma refuses to touch text in a font that has not been loaded; the stub refuses too. */
  const loadedFonts = new Set<string>();
  const fontKey = (font: { family: string; style: string }) => `${font.family}/${font.style}`;
  const pages: StubNode[] = [];

  /**
   * Node stub strict about the ordering Figma actually enforces: a frame has to be in auto layout
   * before its sizing can be set, text needs its font loaded before characters, and only the four
   * corner fields accept a radius binding.
   */
  const BINDABLE = [
    'width',
    'height',
    'itemSpacing',
    'paddingLeft',
    'paddingRight',
    'paddingTop',
    'paddingBottom',
    'topLeftRadius',
    'topRightRadius',
    'bottomLeftRadius',
    'bottomRightRadius',
    'strokeWeight',
    'fontSize',
    'visible',
    'characters'
  ];

  function createNode(type: StubNode['type'], name = ''): StubNode {
    const node: StubNode = {
      id: `n${(uid += 1)}`,
      type,
      name,
      x: 0,
      y: 0,
      width: type === 'TEXT' ? 40 : 100,
      height: type === 'TEXT' ? 16 : 32,
      visible: true,
      parent: null,
      children: [],
      layoutMode: 'NONE',
      primaryAxisAlignItems: 'MIN',
      counterAxisAlignItems: 'MIN',
      clipsContent: true,
      fills: [],
      strokes: [],
      strokeWeight: 1,
      dashPattern: [],
      boundFields: {},
      appendChild(child: StubNode) {
        if (child.parent) child.parent.children = child.parent.children.filter((candidate) => candidate !== child);
        child.parent = this;
        this.children.push(child);
      },
      remove() {
        if (this.parent) this.parent.children = this.parent.children.filter((candidate) => candidate !== this);
        this.parent = null;
      },
      resize(width: number, height: number) {
        this.width = width;
        this.height = height;
      },
      setBoundVariable(field: string, variable: StubVariable) {
        if (!BINDABLE.includes(field)) throw new Error(`${field} is not a bindable node field`);
        if ((field === 'width' || field === 'height') && this.layoutSizingHorizontal === undefined && this.layoutMode === 'NONE') {
          throw new Error(`cannot bind ${field} outside auto layout`);
        }
        this.boundFields[field] = variable.name;
      },
      addComponentProperty(propertyName: string, propertyType: string, defaultValue: string | boolean) {
        if (this.type !== 'COMPONENT_SET') throw new Error('component properties belong on the set');
        this.componentProperties = { ...this.componentProperties, [propertyName]: { type: propertyType, defaultValue } };
        return `${propertyName}#${(uid += 1)}:0`;
      },
      findChildren(predicate: (candidate: StubNode) => boolean) {
        return this.children.filter(predicate);
      },
      findAll(predicate: (candidate: StubNode) => boolean) {
        const out: StubNode[] = [];
        const walk = (node: StubNode) => {
          for (const child of node.children) {
            if (predicate(child)) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      },
      rescale(factor: number) {
        this.width *= factor;
        this.height *= factor;
      },
      async loadAsync() {}
    };

    /**
     * Figma's real rule, which the looser "needs auto layout" check used to let through: FILL is
     * about the *parent*, HUG is about the node. Modelling only the node is how a whole release
     * of Alerts shipped with their content frame unsized.
     */
    const guardSizing = (value: string) => {
      if (value === 'FILL') {
        const parent = node.parent;
        if (!parent || !parent.layoutMode || parent.layoutMode === 'NONE') {
          throw new Error('in set_layoutSizingHorizontal: FILL can only be set on children of auto-layout frames');
        }
        return;
      }
      if (value === 'HUG' && node.type !== 'TEXT' && node.layoutMode === 'NONE') {
        throw new Error('HUG can only be set on auto-layout frames or text children of auto-layout frames');
      }
    };

    Object.defineProperty(node, 'layoutSizingHorizontal', {
      configurable: true,
      get: () => (node as unknown as { _h?: string })._h,
      set(value: string) {
        guardSizing(value);
        (node as unknown as { _h?: string })._h = value;
      }
    });
    Object.defineProperty(node, 'layoutSizingVertical', {
      configurable: true,
      get: () => (node as unknown as { _v?: string })._v,
      set(value: string) {
        guardSizing(value);
        (node as unknown as { _v?: string })._v = value;
      }
    });
    Object.defineProperty(node, 'characters', {
      configurable: true,
      get: () => (node as unknown as { _c?: string })._c,
      set(value: string) {
        if (node.type === 'TEXT' && node.fontName && !loadedFonts.has(fontKey(node.fontName))) {
          throw new Error(`unloaded font "${node.fontName.family} ${node.fontName.style}"`);
        }
        (node as unknown as { _c?: string })._c = value;
      }
    });

    return node;
  }

  function createStyle(kind: StubStyle['kind']): StubStyle {
    const style: StubStyle = {
      kind,
      name: '',
      description: '',
      setBoundVariable(field: string, variable: StubVariable) {
        // Figma only accepts these fields on a text style; anything else should never be sent.
        const allowed = ['fontSize', 'lineHeight', 'letterSpacing', 'paragraphSpacing', 'paragraphIndent', 'fontFamily', 'fontStyle'];
        if (kind !== 'TEXT' || allowed.indexOf(field) === -1) throw new Error(`cannot bind ${field} on a ${kind} style`);
        this.boundVariables = { ...this.boundVariables, [field]: { type: 'VARIABLE_ALIAS', id: variable.id } };
      }
    };
    styles.push(style);
    return style;
  }

  function createVariableCollection(name: string): StubCollection {
    const collection: StubCollection = {
      id: `c${(uid += 1)}`,
      name,
      modes: [{ modeId: `m${(uid += 1)}`, name: 'Mode 1' }] as StubMode[],
      renameMode(modeId: string, next: string) {
        this.modes.find((mode) => mode.modeId === modeId)!.name = next;
      },
      addMode(next: string) {
        if (this.modes.length >= modeLimit) throw new Error(`Limited to ${modeLimit} modes`);
        const modeId = `m${(uid += 1)}`;
        this.modes.push({ modeId, name: next });
        return modeId;
      }
    };
    collections.push(collection);
    return collection;
  }

  const figma = {
    showUI() {},
    notify() {},
    closePlugin() {},
    createFrame: () => createNode('FRAME'),
    createText: () => createNode('TEXT'),
    createComponent: () => createNode('COMPONENT'),
    createNodeFromSvg: (svg: string) => {
      // Enough of Figma's parser to hold the contract that matters: a wrapper sized to its
      // viewBox, one child per shape, and a throw on markup that would draw nothing.
      const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
      if (!viewBox) throw new Error('svg has no viewBox');
      const shapes = svg.match(/<(path|circle|rect|line|polyline|polygon|ellipse)\b/g) || [];
      if (shapes.length === 0) throw new Error('svg has no shapes');
      const frame = createNode('FRAME');
      frame.width = Number(viewBox[1]);
      frame.height = Number(viewBox[2]);
      // Figma hands the root `fill` to the wrapper as well as to the shapes, which is what makes
      // painting the wrapper a real risk rather than a hypothetical one.
      if (!svg.includes('fill="none"')) frame.fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }];
      for (const shape of shapes) {
        const vector = createNode('VECTOR');
        vector.name = shape.slice(1);
        vector.fills = svg.includes('fill="none"') ? [] : [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }];
        vector.strokes = svg.includes('stroke="#000000"') ? [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }] : [];
        frame.appendChild(vector);
      }
      return frame;
    },
    createPage: () => {
      const page = createNode('PAGE');
      pages.push(page);
      return page;
    },
    get root() {
      return { children: pages };
    },
    combineAsVariants(components: StubNode[], parent: StubNode) {
      const set = createNode('COMPONENT_SET');
      parent.appendChild(set);
      for (const component of components) set.appendChild(component);
      set.height = components.length * 40;
      return set;
    },
    createPaintStyle: () => createStyle('PAINT'),
    createTextStyle: () => createStyle('TEXT'),
    createEffectStyle: () => createStyle('EFFECT'),
    createGridStyle: () => createStyle('GRID'),
    getLocalPaintStylesAsync: async () => styles.filter((style) => style.kind === 'PAINT'),
    getLocalTextStylesAsync: async () => styles.filter((style) => style.kind === 'TEXT'),
    getLocalEffectStylesAsync: async () => styles.filter((style) => style.kind === 'EFFECT'),
    getLocalGridStylesAsync: async () => styles.filter((style) => style.kind === 'GRID'),
    async loadFontAsync(font: { family: string; style: string }) {
      if (missingFonts || !availableFonts.includes(font.family)) {
        throw new Error(`font ${font.family} ${font.style} is not available`);
      }
      loadedFonts.add(fontKey(font));
    },
    async listAvailableFontsAsync() {
      return availableFonts.flatMap((family) =>
        ['Regular', 'Bold'].map((style) => ({ fontName: { family, style } }))
      );
    },
    ui: {
      postMessage: (message: PluginMessage) => messages.push(message),
      onmessage: undefined as undefined | ((message: unknown) => Promise<void>)
    },
    variables: {
      getLocalVariableCollectionsAsync: async () => collections,
      getLocalVariablesAsync: async () => variables,
      createVariableCollection,
      createVariable(name: string, collection: StubCollection, resolvedType: string): StubVariable {
        expect(typeof collection).toBe('object');
        const variable: StubVariable = {
          id: `v${(uid += 1)}`,
          name,
          resolvedType,
          variableCollectionId: collection.id,
          description: '',
          scopes: ['ALL_SCOPES'],
          hiddenFromPublishing: false,
          codeSyntax: {} as Record<string, string>,
          valuesByMode: {} as Record<string, unknown>,
          setVariableCodeSyntax(platform: string, value: string) {
            this.codeSyntax[platform] = value;
          },
          setValueForMode(modeId: string, value: unknown) {
            if (!collection.modes.some((mode) => mode.modeId === modeId)) {
              throw new Error(`unknown mode id for ${name}`);
            }
            // The failure this reproduces: writing the family re-renders every text bound to it.
            if (this.scopes.includes('FONT_FAMILY') && typeof value === 'string') {
              const unloaded = ['Regular', 'Bold'].filter((style) => !loadedFonts.has(`${value}/${style}`));
              if (unloaded.length > 0) {
                throw new Error(
                  `in setValueForMode: unloaded font "${value} ${unloaded[0]}". Please call figma.loadFontAsync first.`
                );
              }
            }
            const isAlias = asAlias(value) !== null;
            const channel = (value as { r?: unknown } | null)?.r;
            if (this.resolvedType === 'COLOR' && !isAlias && typeof channel !== 'number') {
              throw new Error(`bad colour on ${name}: ${JSON.stringify(value)}`);
            }
            if (this.resolvedType === 'FLOAT' && !isAlias && !Number.isFinite(value)) {
              throw new Error(`bad number on ${name}: ${JSON.stringify(value)}`);
            }
            this.valuesByMode[modeId] = value;
          }
        };
        variables.push(variable);
        return variable;
      },
      createVariableAlias(target: StubVariable | undefined): StubAlias {
        if (!target) throw new Error('alias to a missing variable');
        return { type: 'VARIABLE_ALIAS', id: target.id };
      },
      setBoundVariableForPaint(paint: StubPaint, field: string, variable: StubVariable): StubPaint {
        if (field !== 'color') throw new Error(`cannot bind ${field} on a paint`);
        if (paint?.type !== 'SOLID') throw new Error('can only bind the colour of a solid paint');
        return { ...paint, boundVariables: { ...paint.boundVariables, [field]: { type: 'VARIABLE_ALIAS', id: variable.id } } };
      },
      setBoundVariableForEffect(effect: StubEffect, field: string, variable: StubVariable): StubEffect {
        const allowed = ['color', 'radius', 'spread', 'offsetX', 'offsetY'];
        if (allowed.indexOf(field) === -1) throw new Error(`cannot bind ${field} on an effect`);
        if (field === 'color' && effect.type !== 'DROP_SHADOW' && effect.type !== 'INNER_SHADOW') {
          throw new Error('only a shadow has a colour');
        }
        return { ...effect, boundVariables: { ...effect.boundVariables, [field]: { type: 'VARIABLE_ALIAS', id: variable.id } } };
      }
    }
  };

  const context = vm.createContext({ figma, __html__: '', console });
  vm.runInContext(readFileSync(PLUGIN_SOURCE, 'utf8'), context);

  return {
    collections,
    variables,
    styles,
    messages,
    loadedFonts,
    pages,
    async run(bundle: unknown) {
      messages.length = 0;
      await figma.ui.onmessage!({ type: 'import', bundle });
      const error = messages.find((message) => message.type === 'error');
      const done = messages.find((message) => message.type === 'done');
      return { error, done };
    }
  };
}

describe('figma-plugin/code.js', () => {
  it('creates every collection, mode and variable in the export bundle', async () => {
    const stub = createStub();
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    expect(done.warnings).toEqual([]);
    expect(stub.collections.map((collection) => collection.name)).toEqual([
      'Theme',
      'Scale',
      'Semantic',
      'Brand',
      'Component'
    ]);
    expect(stub.collections[0].modes.map((mode) => mode.name)).toEqual(['Light', 'Dark']);
    expect(stub.collections[3].modes.map((mode) => mode.name)).toEqual(['Hertls']);
    expect(stub.variables.length).toBeGreaterThan(300);
  });

  it('gives every variable a value in every mode of its collection', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    for (const variable of stub.variables) {
      const collection = stub.collections.find((candidate) => candidate.id === variable.variableCollectionId)!;
      for (const mode of collection.modes) {
        expect(Object.keys(variable.valuesByMode)).toContain(mode.modeId);
      }
    }
  });

  it('resolves cross-collection aliases to the variable, not a copied value', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const surface = stub.variables.find((variable) => variable.name === 'color/surface/default')!;
    const neutral = stub.variables.find((variable) => variable.name === 'color/neutral/1')!;
    for (const value of Object.values(surface.valuesByMode)) {
      expect(value).toEqual({ type: 'VARIABLE_ALIAS', id: neutral.id });
    }
  });

  it('carries description, scopes and web code syntax onto the variable', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const surface = stub.variables.find((variable) => variable.name === 'color/surface/default')!;
    expect(surface.scopes).toEqual(['FRAME_FILL', 'SHAPE_FILL']);
    expect(surface.codeSyntax).toEqual({ WEB: 'var(--color-surface-default)' });
    expect(surface.description).not.toBe('');
  });

  it('hides the primitive tiers from publishing and leaves the consumable tiers visible', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const hiddenIn = (collectionName: string) => {
      const collection = stub.collections.find((candidate) => candidate.name === collectionName)!;
      return stub.variables
        .filter((variable) => variable.variableCollectionId === collection.id)
        .map((variable) => variable.hiddenFromPublishing);
    };

    expect(hiddenIn('Theme').every(Boolean)).toBe(true);
    expect(hiddenIn('Scale').every(Boolean)).toBe(true);
    expect(hiddenIn('Semantic').some(Boolean)).toBe(false);
    expect(hiddenIn('Component').some(Boolean)).toBe(false);
  });

  it('updates in place on a re-run instead of duplicating', async () => {
    const stub = createStub();
    const bundle = buildBundle();
    await stub.run(bundle);
    const count = stub.variables.length;

    const { error, done } = await stub.run(bundle);
    expect(error).toBeUndefined();
    expect(stub.variables.length).toBe(count);
    expect(done.log[0]).toContain('Created 0 variables');
  });

  it('creates every right-panel style in the bundle', async () => {
    const stub = createStub();
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    expect(done.warnings).toEqual([]);
    const countOf = (kind: string) => stub.styles.filter((style) => style.kind === kind).length;
    expect(countOf('PAINT')).toBe(LIBRARY.styles.paint.length);
    expect(countOf('TEXT')).toBe(LIBRARY.styles.text.length);
    expect(countOf('EFFECT')).toBe(LIBRARY.styles.effect.length);
    expect(countOf('GRID')).toBe(LIBRARY.styles.grid.length);
    expect(stub.styles.every((style) => style.name !== '')).toBe(true);
  });

  it('binds a paint style to its semantic variable rather than baking in a colour', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const style = stub.styles.find((candidate) => candidate.name === 'Color/Surface/Default')!;
    const variable = stub.variables.find(
      (candidate) => candidate.name === 'color/surface/default' && candidate.variableCollectionId === stub.collections[2].id
    )!;
    expect(style.paints![0].boundVariables!.color).toEqual({ type: 'VARIABLE_ALIAS', id: variable.id });
  });

  it('binds effect colour and radius, and text size and line height', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const effect = stub.styles.find((candidate) => candidate.kind === 'EFFECT' && candidate.name === 'Effect/Elevation/Raised')!;
    expect(Object.keys(effect.effects![0].boundVariables!).sort()).toEqual(['color', 'radius']);

    const text = stub.styles.find((candidate) => candidate.kind === 'TEXT' && candidate.name === 'Typography/Body/S')!;
    // fontFamily rides along on every text style: that is what makes the typeface global.
    expect(Object.keys(text.boundVariables!).sort()).toEqual(['fontFamily', 'fontSize', 'lineHeight']);
    expect(text.fontName).toEqual({ family: 'Inter', style: 'Regular' });
    expect(text.lineHeight).toEqual({ value: 20, unit: 'PIXELS' });
  });

  it('carries the global typeface through as a STRING variable every text style binds', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const primitive = stub.variables.find((candidate) => candidate.name === 'font-family/sans')!;
    expect(primitive.resolvedType).toBe('STRING');
    expect(primitive.scopes).toEqual(['FONT_FAMILY']);
    expect(Object.values(primitive.valuesByMode)).toEqual(['Inter']);

    const role = stub.variables.find((candidate) => candidate.name === 'font-family/default')!;
    expect(Object.values(role.valuesByMode).every((value) => asAlias(value)?.id === primitive.id)).toBe(true);

    for (const style of stub.styles.filter((candidate) => candidate.kind === 'TEXT')) {
      expect(style.boundVariables?.fontFamily, style.name).toEqual({ type: 'VARIABLE_ALIAS', id: role.id });
    }
  });

  it('leaves grid styles unbound, because Figma has no binding API for them', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    for (const style of stub.styles.filter((candidate) => candidate.kind === 'GRID')) {
      expect(style.boundVariables).toBeUndefined();
      expect(style.layoutGrids![0].visible).toBe(true);
      expect(style.layoutGrids![0].count).toBeGreaterThan(0);
    }
  });

  it('updates styles in place on a re-run instead of duplicating', async () => {
    const stub = createStub();
    const bundle = buildBundle();
    await stub.run(bundle);
    const count = stub.styles.length;

    const { done } = await stub.run(bundle);
    expect(stub.styles.length).toBe(count);
    expect(done.log.join(' ')).toContain('Created 0 styles');
  });

  it('imports styles on their own, binding against variables already in the file', async () => {
    const stub = createStub();
    const bundle = buildBundle();
    await stub.run(bundle);

    const stylesOnly = { manifest: null, files: { 'styles.json': bundle.files['styles.json'] } };
    const { error, done } = await stub.run(stylesOnly);
    expect(error).toBeUndefined();
    expect(done.log.join(' ')).toContain(`Bound ${LIBRARY.bindings.length} style properties`);
    // No manifest means no variable pass at all — not a pass that silently created nothing.
    expect(done.log.some((line: string) => line.indexOf('Created') === 0 && line.indexOf('variables') !== -1)).toBe(false);
  });

  it('loads the fonts before writing the family variable that re-renders bound text', async () => {
    // Regression: writing font-family/sans is not an inert value change once text styles bind it,
    // and Figma rejected the write with "unloaded font" before the styles pass ever ran.
    const poppins: TokenLibrary = buildSyncedLibrary(sampleLibrary, undefined, 'Poppins');
    const stub = createStub();
    const { error, done } = await stub.run(buildBundle(poppins));

    expect(error).toBeUndefined();
    expect(done.warnings).toEqual([]);
    expect([...stub.loadedFonts]).toContain('Poppins/Regular');
    expect([...stub.loadedFonts]).toContain('Poppins/Bold');
    const variable = stub.variables.find((candidate) => candidate.name === 'font-family/sans')!;
    expect(Object.values(variable.valuesByMode)).toEqual(['Poppins']);
    for (const style of stub.styles.filter((candidate) => candidate.kind === 'TEXT')) {
      expect(style.fontName!.family).toBe('Poppins');
    }
  });

  it('loads the fonts already on the file, which a family change re-renders too', async () => {
    const stub = createStub();
    await stub.run(buildBundle());
    stub.loadedFonts.clear();

    const poppins: TokenLibrary = buildSyncedLibrary(sampleLibrary, undefined, 'Poppins');
    const { error } = await stub.run(buildBundle(poppins));

    expect(error).toBeUndefined();
    // Inter is on the styles already in the file; Poppins is what the bundle asks for.
    expect([...stub.loadedFonts]).toContain('Inter/Regular');
    expect([...stub.loadedFonts]).toContain('Poppins/Regular');
  });

  it('keeps going when a font is not installed, reporting it against the variable', async () => {
    const stub = createStub({ availableFonts: ['Inter'] });
    const missing: TokenLibrary = buildSyncedLibrary(sampleLibrary, undefined, 'Comic Neue');
    const { error, done } = await stub.run(buildBundle(missing));

    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).toContain('Comic Neue');
    // The other 356 variables still landed.
    expect(stub.variables.length).toBeGreaterThan(300);
    const colour = stub.variables.find((candidate) => candidate.name === 'color/neutral/9')!;
    expect(Object.keys(colour.valuesByMode).length).toBeGreaterThan(0);
  });

  it('names an icon font the file has never had, rather than failing as a bare unloaded font', async () => {
    // An icon set arrives as a token long before anyone installs the typeface, so the warning has
    // to say which family to install — not just that some variable was rejected.
    const stub = createStub({ availableFonts: ['Inter', 'Poppins'] });
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).toContain('Phosphor');
    expect(done.warnings.join(' ')).toContain('not installed for this file');
    // The run still lands everything that does not depend on that family.
    const colour = stub.variables.find((candidate) => candidate.name === 'color/neutral/9')!;
    expect(Object.keys(colour.valuesByMode).length).toBeGreaterThan(0);
  });

  it('builds the Icons Library page only for the sets the dialog ticked', async () => {
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    const { error, done } = await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    expect(error).toBeUndefined();
    const page = stub.pages.find((candidate) => candidate.name === 'Icons Library')!;
    expect(page).toBeDefined();

    // One group per size, because the system draws icons at 16 and at 24.
    const frames = page.children.filter((child) => child.type === 'FRAME');
    expect(frames.map((frame) => frame.name)).toEqual([
      'Phosphor · 16 — Phosphor',
      'Phosphor · 24 — Phosphor'
    ]);

    const components = frames[0].children.filter((child) => child.type === 'COMPONENT');
    expect(components).toHaveLength(iconCount('phosphor'));
    // The slash is what gives the assets panel its folders.
    expect(components.map((component) => component.name)).toContain('Phosphor/16/house');
    expect(frames[1].children.map((component) => component.name)).toContain('Phosphor/24/house');
    expect(done.log.join(' ')).toContain('on the "Icons Library" page');
  });

  it('sizes each icon through the size token rather than a literal', async () => {
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    const page = stub.pages.find((candidate) => candidate.name === 'Icons Library')!;
    const small = page.children[0].children[0];
    const large = page.children[1].children[0];
    expect(small.boundFields.width).toBe('size/icon/sm');
    expect(large.boundFields.width).toBe('size/icon/lg');

    // And the artwork is scaled to the box, not left at its 256px viewBox.
    expect(small.children[0].width).toBeCloseTo(16, 5);
    expect(large.children[0].width).toBeCloseTo(24, 5);
  });

  it('lands on the same page name the studio declares, even without one in the file', async () => {
    // The plugin carries its own fallback for a hand-made bundle, and the studio carries the
    // constant. Two declarations of one page name is exactly the pair that drifts.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    const withoutPageName = { ...(bundle.files['icons.json'] as Record<string, unknown>) };
    delete withoutPageName.page;

    const { error } = await stub.run({
      manifest: null,
      files: { 'icons.json': withoutPageName },
      importIcons: true,
      iconSets: ['phosphor']
    });

    expect(error).toBeUndefined();
    expect(stub.pages.map((candidate) => candidate.name)).toContain(ICONS_PAGE);
  });

  it('leaves the file alone when the icons switch is off', async () => {
    // Thousands of components is not something to do to a file because a JSON file was in the drop.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    const { error, done } = await stub.run(bundle);

    expect(error).toBeUndefined();
    expect(stub.pages.some((candidate) => candidate.name === 'Icons Library')).toBe(false);
    expect(done.log.join(' ')).toContain('not ticked');
  });

  it('builds the Icons Library from icons.json alone, touching no variables', async () => {
    // The run a designer makes when they skipped the icon set the first time round.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    const { error, done } = await stub.run({
      manifest: null,
      files: { 'icons.json': bundle.files['icons.json'] },
      importIcons: true,
      iconSets: ['phosphor']
    });

    expect(error).toBeUndefined();
    expect(stub.pages.some((candidate) => candidate.name === 'Icons Library')).toBe(true);
    expect(stub.variables).toHaveLength(0);
    expect(done.log.join(' ')).toContain('on the "Icons Library" page');
  });

  it('carries both sets so an unadopted one can still be built later', async () => {
    const bundle = await buildBundleWithIcons();
    const icons = bundle.files['icons.json'] as { sets: Array<{ id: string; selected: boolean }> };
    expect(icons.sets.map((set) => set.id)).toEqual(['phosphor', 'lucide']);
    expect(icons.sets.map((set) => set.selected)).toEqual([true, false]);
  });

  it('draws the icons on a machine with neither icon font installed', async () => {
    // The reason the artwork travels as geometry rather than as codepoints: a setup step between
    // a designer and their icons is a step that does not happen, and skipping it used to produce
    // an empty page and a warning instead of icons.
    const stub = createStub({ availableFonts: ['Inter', 'Poppins'] });
    const bundle = await buildBundleWithIcons();
    const { error, done } = await stub.run({ ...bundle, importIcons: true, iconSets: ['lucide'] });

    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).not.toContain('lucide');
    const page = stub.pages.find((candidate) => candidate.name === 'Icons Library')!;
    expect(page.children.filter((child) => child.type === 'FRAME')).toHaveLength(2);
    expect(page.children[0].children.length).toBe(iconCount('lucide'));
  });

  it('keeps a stroked set stroked and a filled set filled', async () => {
    // Lucide draws with strokes and no fill; handing Figma bare paths would have drawn nothing.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['lucide', 'phosphor'] });

    const page = stub.pages.find((candidate) => candidate.name === 'Icons Library')!;
    const byName = (name: string) => page.children.find((child) => child.name.startsWith(name))!;
    const lucideShape = byName('Lucide · 16').children[0].children[0].children[0];
    const phosphorShape = byName('Phosphor · 16').children[0].children[0].children[0];

    expect(lucideShape.strokes).toHaveLength(1);
    expect(lucideShape.fills).toHaveLength(0);
    expect(phosphorShape.fills).toHaveLength(1);
    expect(phosphorShape.boundFields).toBeDefined();

    // And the wrapper frame stays unpainted, or every filled icon sits on a solid square.
    const wrapper = byName('Phosphor · 16').children[0].children[0];
    expect(wrapper.fills).toHaveLength(0);
  });

  it('applies the rest of a text style when the font is missing, and says so', async () => {
    const stub = createStub({ missingFonts: true });
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).toContain('is not available in this file');
    const text = stub.styles.find((candidate) => candidate.kind === 'TEXT')!;
    expect(text.fontName).toBeUndefined();
    expect(text.fontSize).toBeGreaterThan(0);
  });

  it('builds a component set per spec, with every variant', async () => {
    const stub = createStub();
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
    expect(page).toBeDefined();

    const sets = page.children.filter((child) => child.type === 'COMPONENT_SET');
    expect(sets.map((set) => set.name)).toEqual(['Button', 'Input', 'Card', 'Tag', 'Switch', 'Checkbox', 'Radio', 'Alert']);
    expect(sets.map((set) => set.children.length)).toEqual([60, 12, 4, 24, 8, 6, 4, 16]);
    expect(done.log.join(' ')).toContain('Built 8 component sets');
  });

  it('spreads a set into a grid instead of stacking every variant on one spot', async () => {
    // combineAsVariants leaves all 60 variants at 0,0 unless the set is told to lay them out.
    const stub = createStub();
    await stub.run(buildBundle());
    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
    const button = page.children.find((child) => child.name === 'Button')!;

    expect(button.layoutMode).toBe('HORIZONTAL');
    expect(button.layoutWrap).toBe('WRAP');
    expect(button.paddingLeft).toBeGreaterThan(0);
  });

  it('sizes a nested FILL frame, which needs its parent to exist first', async () => {
    // Alert's content frame fills the row. Setting that before the append made Figma reject it,
    // and the alert shipped with an unsized content frame and a warning nobody could act on.
    const stub = createStub();
    const { done } = await stub.run(buildBundle());
    expect(done.warnings.join(' ')).not.toContain('Could not set sizing');

    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
    const alert = page.children.find((child) => child.name === 'Alert')!;
    const content = alert.children[0].children.find((child) => child.name === 'Content')!;
    expect(content.layoutSizingHorizontal).toBe('FILL');
  });

  it('names each variant the way Figma parses axes', () => {
    // Guard the naming contract itself: Figma derives the property panel from these names.
    const stub = createStub();
    return stub.run(buildBundle()).then(() => {
      const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
      const button = page.children.find((child) => child.name === 'Button')!;
      expect(button.children.map((child) => child.name)).toContain('Type=Primary, Danger=False, Size=Large, Disabled=False');
      for (const variant of button.children) {
        expect(variant.name).toMatch(/^Type=\w+, Danger=(True|False), Size=\w+, Disabled=(True|False)$/);
      }
    });
  });

  it('binds the component geometry to Component-tier variables, not to numbers', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
    const button = page.children.find((child) => child.name === 'Button')!;
    const large = button.children.find((child) => child.name === 'Type=Primary, Danger=False, Size=Large, Disabled=False')!;

    expect(large.boundFields.height).toBe('button/size-lg/height');
    expect(large.boundFields.paddingLeft).toBe('button/size-lg/padding-x');
    expect(large.boundFields.topLeftRadius).toBe('button/base/radius');
    expect(large.boundFields.bottomRightRadius).toBe('button/base/radius');

    const label = large.children.find((child) => child.name === 'Label')!;
    expect(label.boundFields.fontSize).toBe('button/size-lg/font-size');
    expect(label.characters).toBe('Button');
  });

  it('binds every fill and stroke to a variable rather than baking a colour in', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
    const button = page.children.find((child) => child.name === 'Button')!;
    const primary = button.children.find((child) => child.name === 'Type=Primary, Danger=False, Size=Middle, Disabled=False')!;
    const bg = stub.variables.find((candidate) => candidate.name === 'button/primary/bg')!;

    expect(primary.fills[0].boundVariables!.color).toEqual({ type: 'VARIABLE_ALIAS', id: bg.id });

    const dashed = button.children.find((child) => child.name === 'Type=Dashed, Danger=False, Size=Middle, Disabled=False')!;
    expect(dashed.dashPattern).toEqual([4, 4]);
    expect(dashed.strokes).toHaveLength(1);

    const link = button.children.find((child) => child.name === 'Type=Link, Danger=False, Size=Middle, Disabled=False')!;
    expect(link.fills).toEqual([]);
    expect(link.strokes).toEqual([]);
  });

  it('adds the text and boolean properties to the set, attached to real layers', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
    const button = page.children.find((child) => child.name === 'Button')!;
    expect(Object.keys(button.componentProperties!)).toEqual(['Label', 'Icon']);
    expect(button.componentProperties!.Icon.defaultValue).toBe(false);

    const variant = button.children[0];
    const label = variant.children.find((child) => child.name === 'Label')!;
    const icon = variant.children.find((child) => child.name === 'Icon')!;
    expect(label.componentPropertyReferences!.characters).toMatch(/^Label#/);
    expect(icon.componentPropertyReferences!.visible).toMatch(/^Icon#/);
    // The icon ships hidden; the boolean property is what reveals it.
    expect(icon.visible).toBe(false);
  });

  it('leaves an existing component set alone unless the run asks to replace it', async () => {
    const stub = createStub();
    await stub.run(buildBundle());
    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;
    const before = page.children.filter((child) => child.type === 'COMPONENT_SET').length;

    const second = await stub.run(buildBundle());
    expect(second.done.warnings.join(' ')).toContain('already on the Components page');
    expect(page.children.filter((child) => child.type === 'COMPONENT_SET')).toHaveLength(before);
    expect(second.done.log.join(' ')).toContain('Built 0 component sets');
  });

  it('replaces the set when the run asks, without leaving the old one behind', async () => {
    const stub = createStub();
    await stub.run(buildBundle());
    const page = stub.pages.find((candidate) => candidate.name === 'Components')!;

    const bundle = buildBundle() as Record<string, unknown>;
    bundle.replaceComponents = true;
    const { done } = await stub.run(bundle);

    expect(done.log.join(' ')).toContain('Built 8 component sets');
    const sets = page.children.filter((child) => child.type === 'COMPONENT_SET');
    expect(sets.map((set) => set.name).sort()).toEqual(['Alert', 'Button', 'Card', 'Checkbox', 'Input', 'Radio', 'Switch', 'Tag']);
  });

  it('reports a mode limit as a plan limit rather than failing silently', async () => {
    const stub = createStub({ modeLimit: 1 });
    const { error } = await stub.run(buildBundle());

    expect(error.message).toContain('Could not add mode "Dark"');
    expect(error.message).toContain('Figma limits modes per collection by plan');
  });

  it('warns instead of throwing when the manifest lists a file that was not supplied', async () => {
    const stub = createStub();
    const bundle = buildBundle();
    delete (bundle.files as Record<string, unknown>)['theme.dark.json'];

    const { error, done } = await stub.run(bundle);
    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).toContain('theme.dark.json');
  });
});
