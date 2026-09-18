import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../src/domain/sampleLibrary';
import { buildSyncedLibrary } from '../src/lib/syncedLibrary';
import { createFigmaExportFiles } from '../src/lib/figmaDtcg';
import { createStylesExportFile } from '../src/lib/figmaStyles';
import { createComponentsExportFile, type RenderNode } from '../src/lib/figmaComponents';
import { createIconsExportFile, ICONS_PAGE } from '../src/lib/figmaIcons';
import { iconCount, loadIconArtwork } from '../src/features/variables/IconLibraryEditor';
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
  id: string;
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
  type: 'FRAME' | 'TEXT' | 'COMPONENT' | 'COMPONENT_SET' | 'PAGE' | 'INSTANCE' | 'VECTOR';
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
  childrenWhenLaidOut?: number;
  fillStyleId: string;
  strokeStyleId: string;
  textStyleId: string;
  effectStyleId: string;
  setEffectStyleIdAsync(id: string): Promise<void>;
  setFillStyleIdAsync(id: string): Promise<void>;
  setStrokeStyleIdAsync(id: string): Promise<void>;
  setTextStyleIdAsync(id: string): Promise<void>;
  key: string;
  mainComponent?: StubNode;
  createInstance(): StubNode;
  findAllWithCriteria(criteria: { types: string[] }): StubNode[];
  clone(): StubNode;
  strokes: StubPaint[];
  strokeWeight: number;
  dashPattern: number[];
  characters?: string;
  fontName?: { family: string; style: string };
  componentPropertyReferences?: Record<string, string>;
  componentProperties?: Record<string, { type: string; defaultValue: string | boolean }>;
  boundFields: Record<string, string>;
  removed: boolean;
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
  const icons = await createIconsExportFile(library, loadIconArtwork);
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
  availableFonts = ['Inter', 'Poppins', 'Phosphor'],
  // Unpublished is the ordinary state of a file being set up, and the state in which every
  // component key is empty.
  published = false
}: { modeLimit?: number; missingFonts?: boolean; availableFonts?: string[]; published?: boolean } = {}) {
  let uid = 0;
  const collections: StubCollection[] = [];
  const variables: StubVariable[] = [];
  const messages: PluginMessage[] = [];
  const styles: StubStyle[] = [];
  /** Figma refuses to touch text in a font that has not been loaded; the stub refuses too. */
  const loadedFonts = new Set<string>();
  let svgParses = 0;
  const fontKey = (font: { family: string; style: string }) => `${font.family}/${font.style}`;
  // A Figma file always has at least one page, and this one is the page the import must never
  // touch — which only means anything if the stub actually starts with it.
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

  // Every node ever made, so a swap property can be checked against what the file actually holds.
  const allNodes: StubNode[] = [];

  function isInsideInstance(node: StubNode) {
    let parent = node.parent;
    while (parent) {
      if (parent.type === 'INSTANCE') return true;
      parent = parent.parent;
    }
    return false;
  }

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
      primaryAxisAlignItems: 'MIN',
      counterAxisAlignItems: 'MIN',
      clipsContent: true,
      fills: [],
      strokes: [],
      strokeWeight: 1,
      dashPattern: [],
      boundFields: {},
      removed: false,
      appendChild(child: StubNode) {
        if (child.parent && isInsideInstance(child)) {
          throw new Error('in appendChild: Cannot move node. Node is inside of an instance');
        }
        if (child.parent) child.parent.children = child.parent.children.filter((candidate) => candidate !== child);
        child.parent = this;
        this.children.push(child);
      },
      remove() {
        if (this.parent) this.parent.children = this.parent.children.filter((candidate) => candidate !== this);
        this.parent = null;
        this.removed = true;
      },
      resize(width: number, height: number) {
        this.width = width;
        this.height = height;
      },
      setBoundVariable(field: string, variable: StubVariable) {
        if (!BINDABLE.includes(field)) throw new Error(`${field} is not a bindable node field`);
        if (field === 'fontSize' && this.type !== 'TEXT') {
          throw new Error(`in setBoundVariable: invalid variable field for non-text node: '${field}'`);
        }
        if (this.type === 'TEXT' && field !== 'fontSize' && field !== 'characters' && field !== 'visible') {
          throw new Error(`in setBoundVariable: invalid field for text node: '${field}'`);
        }
        if ((field === 'width' || field === 'height') && this.layoutSizingHorizontal === undefined && this.layoutMode === 'NONE') {
          throw new Error(`cannot bind ${field} outside auto layout`);
        }
        this.boundFields[field] = variable.name;
      },
      addComponentProperty(propertyName: string, propertyType: string, defaultValue: string | boolean) {
        if (this.type !== 'COMPONENT_SET') throw new Error('component properties belong on the set');
        if (propertyType === 'INSTANCE_SWAP') {
          // The error a real import produced for every swap property: an empty key is not a
          // component, and Figma says so in terms of the type rather than the value.
          // An empty value names nothing. Without this it matches every unpublished component,
          // whose key is also empty — which is how the guard came to pass on the bug it was
          // written to catch.
          const names =
            typeof defaultValue === 'string' &&
            defaultValue !== '' &&
            allNodes.some(
              (candidate) =>
                candidate.type === 'COMPONENT' && (candidate.key === defaultValue || candidate.id === defaultValue)
            );
          if (!names) throw new Error('in addComponentProperty: Property value is incompatible with component property type');
        }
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
      // Figma only fills a component's key once the file has been published, so in an
      // unpublished file — which is what every first import is — the key is the empty string.
      key: published ? `key-${(uid += 1)}` : '',
      createInstance(): StubNode {
        const instance = createNode('INSTANCE');
        instance.name = this.name;
        instance.mainComponent = this;
        instance.width = this.width;
        instance.height = this.height;
        instance.layoutMode = this.layoutMode;
        for (const child of this.children) instance.appendChild(child.clone());
        return instance;
      },
      findAllWithCriteria({ types }: { types: string[] }) {
        return this.findAll((candidate: StubNode) => types.indexOf(candidate.type) !== -1);
      },
      fillStyleId: '',
      strokeStyleId: '',
      textStyleId: '',
      effectStyleId: '',
      async setEffectStyleIdAsync(id: string) {
        if (!styles.some((style) => style.id === id)) throw new Error('no such effect style');
        this.effectStyleId = id;
      },
      async setFillStyleIdAsync(id: string) {
        if (!styles.some((style) => style.id === id)) throw new Error('no such paint style');
        this.fillStyleId = id;
      },
      async setStrokeStyleIdAsync(id: string) {
        if (!styles.some((style) => style.id === id)) throw new Error('no such paint style');
        this.strokeStyleId = id;
      },
      async setTextStyleIdAsync(id: string) {
        if (this.type !== 'TEXT') throw new Error('text styles belong on text');
        if (!styles.some((style) => style.id === id)) throw new Error('no such text style');
        this.textStyleId = id;
      },
      clone(): StubNode {
        // Deep, and detached: Figma hands back a copy with no parent, which is what lets the
        // icons pass parse one SVG and reuse it at the other size.
        const copy = createNode(this.type);
        copy.name = this.name;
        copy.width = this.width;
        copy.height = this.height;
        copy.fills = this.fills.map((paint) => ({ ...paint }));
        copy.strokes = this.strokes.map((paint) => ({ ...paint }));
        for (const child of this.children) copy.appendChild(child.clone());
        return copy;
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

    allNodes.push(node);

    Object.defineProperty(node, 'layoutMode', {
      configurable: true,
      get: () => (node as unknown as { _lm?: string })._lm ?? 'NONE',
      set(value: string) {
        if (!['NONE', 'HORIZONTAL', 'VERTICAL'].includes(value)) {
          throw new Error('in set_layoutMode: Property "layoutMode" failed validation: Required value missing');
        }
        // Remembered so a test can tell whether a grid was switched on before or after it was
        // filled — the difference between one layout pass and one per child.
        if (value !== 'NONE' && (node as unknown as { _lm?: string })._lm === undefined) {
          node.childrenWhenLaidOut = node.children.length;
        }
        (node as unknown as { _lm?: string })._lm = value;
      }
    });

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
    Object.defineProperty(node, 'componentPropertyReferences', {
      configurable: true,
      get: () => (node as unknown as { _refs?: Record<string, string> })._refs,
      set(value: Record<string, string> | undefined) {
        if (isInsideInstance(node)) {
          throw new Error('in set_componentPropertyReferences: Cannot modify a layer inside an instance');
        }
        (node as unknown as { _refs?: Record<string, string> })._refs = value;
      }
    });

    // Real Figma throws on every property but `removed` once a node is gone, and a removed page
    // can still be sitting in `figma.root.children` — which is how a page lookup came to throw
    // `in get_name: The node with id "…" does not exist` and take a whole import with it.
    let nodeName = name;
    Object.defineProperty(node, 'name', {
      enumerable: true,
      get() {
        if (node.removed) throw new Error(`in get_name: The node with id "${node.id}" does not exist`);
        return nodeName;
      },
      set(value: string) {
        nodeName = value;
      }
    });

    return node;
  }

  function createStyle(kind: StubStyle['kind']): StubStyle {
    const style: StubStyle = {
      kind,
      // Figma gives every style an id, and it is what a node holds to say it wears one.
      id: `s${(uid += 1)}`,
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

  // Seeded before anything runs: the Cover page is what the import must leave alone.
  const cover = createNode('PAGE');
  cover.name = 'Cover';
  pages.push(cover);

  const figma = {
    showUI() {},
    notify() {},
    closePlugin() {},
    createFrame: () => createNode('FRAME'),
    createText: () => createNode('TEXT'),
    createComponent: () => createNode('COMPONENT'),
    createNodeFromSvg: (svg: string) => {
      svgParses += 1;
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
      return {
        children: pages,
        // Figma moves a page to the end when it is appended again, which is how page order is set.
        appendChild(page: StubNode) {
          const at = pages.indexOf(page);
          if (at !== -1) pages.splice(at, 1);
          pages.push(page);
        }
      };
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

  // Figma gives a plugin setTimeout, and the icons pass uses it to hand the painting thread back
  // between batches. A sandbox without it would make that yield look like a bug.
  const context = vm.createContext({ figma, __html__: '', console, setTimeout });
  vm.runInContext(readFileSync(PLUGIN_SOURCE, 'utf8'), context);

  return {
    collections,
    variables,
    styles,
    messages,
    loadedFonts,
    get svgParses() {
      return svgParses;
    },
    styleName(id: string) {
      return styles.find((style) => style.id === id)?.name ?? '';
    },
    componentSet(name: string) {
      const page = pages.find((candidate) => candidate.name === name)!;
      return page.children.find((child) => child.type === 'COMPONENT_SET')!;
    },
    iconComponent(name: string) {
      const page = pages.find((candidate) => candidate.name === 'Icons Library')!;
      return page.findAll((node: StubNode) => node.type === 'COMPONENT' && node.name === name)[0];
    },
    get progress() {
      return messages.filter((message) => message.type === 'progress').map((message) => message.message ?? '');
    },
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

  it('quietly skips an icon font variable when the font is not installed', async () => {
    // The icon page is drawn as vectors, so a missing icon font is only a code-consumption token.
    // It should not leave a scary warning at the end of an otherwise successful library import.
    const stub = createStub({ availableFonts: ['Inter', 'Poppins'] });
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).not.toContain('Phosphor');
    expect(done.warnings.join(' ')).not.toContain('not installed for this file');
    const iconFont = stub.variables.find((candidate) => candidate.name === 'icon-family/phosphor')!;
    expect(Object.keys(iconFont.valuesByMode)).toHaveLength(0);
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

    // And the artwork is scaled inside the box, not left at its 256px viewBox or stretched edge to edge.
    expect(small.children[0].width).toBeCloseTo(14, 5);
    expect(large.children[0].width).toBeCloseTo(20, 5);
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

  it('sits the icons on a surface, in both cases through a token', async () => {
    // The page is a sheet with content on it like any other. Both ends are bound, so switching
    // the file to dark mode moves the icons and the sheet under them together.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    const idOf = (name: string) => stub.variables.find((candidate) => candidate.name === name)!.id;
    const page = stub.pages.find((candidate) => candidate.name === 'Icons Library')!;
    const grid = page.children[0];

    expect(grid.fills).toHaveLength(1);
    expect(grid.fills[0].boundVariables?.color).toEqual({
      type: 'VARIABLE_ALIAS',
      id: idOf('color/surface/default')
    });

    const shape = grid.children[0].children[0].children[0];
    expect(shape.fills[0].boundVariables?.color).toEqual({
      type: 'VARIABLE_ALIAS',
      id: idOf('color/content/primary')
    });
  });

  it('says so rather than guessing when the surface token is missing', async () => {
    // An icons-only drop into a file that has no variables yet: the page still builds, and the
    // warning names what is absent instead of leaving a mystery-coloured sheet.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    const { done } = await stub.run({
      manifest: null,
      files: { 'icons.json': bundle.files['icons.json'] },
      importIcons: true,
      iconSets: ['phosphor']
    });

    expect(done.warnings.join(' ')).toContain('color/surface/default');
    expect(done.warnings.join(' ')).toContain('color/content/primary');
    const page = stub.pages.find((candidate) => candidate.name === 'Icons Library')!;
    expect(page.children[0].fills).toHaveLength(0);
  });

  it('parses each icon once and reuses it at the other size', async () => {
    // Two sizes used to mean two parses of identical markup — the most expensive call in the pass,
    // run twice for artwork that is the same either way.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['lucide'] });

    expect(stub.svgParses).toBe(iconCount('lucide'));
  });

  it('fills each grid before switching its layout on', async () => {
    // Appending into a live auto-layout frame makes Figma reflow the whole wrap every time: 1,512
    // icons is over a million layout passes for one frame, and it is what made the import hang.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['lucide'] });

    const page = stub.pages.find((candidate) => candidate.name === 'Icons Library')!;
    for (const frame of page.children.filter((child) => child.type === 'FRAME')) {
      expect(frame.childrenWhenLaidOut, frame.name).toBe(iconCount('lucide'));
    }
  });

  it('hands the painting thread back while it draws', async () => {
    // Figma runs a plugin on the thread that paints. Without a break the window does not lag, it
    // stops — and the progress line never reaches the dialog either.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    const { done } = await stub.run({ ...bundle, importIcons: true, iconSets: ['lucide'] });

    const progress = stub.progress.filter((line) => line.includes('Lucide — ') && line.includes(' of '));
    expect(progress.length).toBeGreaterThan(5);
    expect(done.log.join(' ')).toContain('on the "Icons Library" page');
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

  it('skips text padding bindings from older component payloads without warning', async () => {
    const stub = createStub();
    const bundle = buildBundle();
    const components = bundle.files['components.json'] as {
      sets: Array<{ name: string; variants: Array<{ node: RenderNode }> }>;
    };
    const switchSet = components.sets.find((set) => set.name === 'Switch')!;

    const walk = (node: RenderNode) => {
      if (node.type === 'TEXT' && node.name === 'Label') {
        node.bind = {
          ...(node.bind || {}),
          paddingLeft: 'switch/base/padding-x',
          paddingRight: 'switch/base/padding-x'
        };
      }
      for (const child of node.children || []) walk(child);
    };
    for (const variant of switchSet.variants) walk(variant.node);

    const { error, done } = await stub.run(bundle);

    expect(error).toBeUndefined();
    expect(done.warnings.join(' ')).not.toContain('paddingLeft on Label');
    expect(done.warnings.join(' ')).not.toContain('paddingRight on Label');
  });

  it('builds a component set per spec, with every variant', async () => {
    const stub = createStub();
    const { error, done } = await stub.run(buildBundle());

    expect(error).toBeUndefined();
    // A page each, so a component can be opened without scrolling past the other seven.
    const names = ["Button", "Input", "AutoComplete", "ColorPicker", "Mentions", "Card", "Tag", "Switch", "Checkbox", "Radio", "Modal", "Form", "Table", "Menu", "Dropdown", "Calendar", "Carousel", "Image", "QRCode", "PageHeader", "Tour", "Transfer", "Cascader", "TreeSelect", "Tree", "Anchor", "Typography", "FloatButton", "DatePicker", "TimePicker", "Upload", "Rate", "Descriptions", "Popover", "Drawer", "Popconfirm", "Select", "Pagination", "Empty", "Result", "Statistic", "Message", "Notification", "Skeleton", "Slider", "Steps", "Timeline", "Collapse", "Segmented", "InputNumber", "Breadcrumb", "Tabs", "Tooltip", "Spin", "Avatar", "List", "Comment", "Badge", "Divider", "Flex", "Grid", "Layout", "Space", "Splitter", "Progress", "Alert", "Watermark", "Affix", "App", "ConfigProvider", "Util"];
    expect(names.map((name) => stub.componentSet(name).name)).toEqual(names);
    expect(names.map((name) => stub.componentSet(name).children.length)).toEqual([60, 12, 12, 6, 12, 4, 24, 8, 6, 4, 4, 8, 4, 6, 8, 6, 2, 2, 2, 4, 3, 2, 12, 12, 6, 2, 14, 4, 12, 12, 4, 4, 4, 8, 4, 2, 12, 12, 2, 8, 3, 5, 8, 6, 2, 16, 8, 4, 4, 12, 2, 8, 4, 6, 6, 8, 2, 10, 12, 8, 6, 4, 6, 2, 6, 16, 2, 2, 2, 3, 4]);
    expect(done.log.join(' ')).toContain('Built 71 component sets');
  });

  it('groups the pages the way Ant Design Vue groups its documentation', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    // Figma has no page groups, so an empty page named like a heading is what divides the list.
    expect(stub.pages.map((page) => page.name)).toEqual(["Cover", "—— General ——", "Button", "Typography", "FloatButton", "—— Layout ——", "Divider", "Flex", "Grid", "Layout", "Space", "Splitter", "—— Navigation ——", "Menu", "Dropdown", "PageHeader", "Anchor", "Pagination", "Steps", "Breadcrumb", "—— Data Entry ——", "Input", "AutoComplete", "ColorPicker", "Mentions", "Switch", "Checkbox", "Radio", "Form", "Transfer", "Cascader", "TreeSelect", "DatePicker", "TimePicker", "Upload", "Rate", "Select", "Slider", "InputNumber", "—— Data Display ——", "Card", "Tag", "Table", "Calendar", "Carousel", "Image", "QRCode", "Tour", "Tree", "Descriptions", "Popover", "Empty", "Statistic", "Timeline", "Collapse", "Segmented", "Tabs", "Tooltip", "Avatar", "List", "Comment", "Badge", "—— Feedback ——", "Modal", "Drawer", "Popconfirm", "Result", "Message", "Notification", "Skeleton", "Spin", "Progress", "Alert", "Watermark", "—— Other ——", "Affix", "App", "ConfigProvider", "Util"]);
  });

  it('walks past a page that has been deleted out from under it', async () => {
    // A removed node stays in `figma.root.children`, and reading its name throws
    // `in get_name: The node with id "89:11552" does not exist`. That threw out of the page
    // lookup and ended the import after the styles, with not one component built.
    const stub = createStub();
    await stub.run(buildBundle());
    const tag = stub.pages.find((page) => page.name === 'Tag');
    expect(tag).toBeDefined();
    tag?.remove();

    const { error, done } = await stub.run({ ...buildBundle(), replaceComponents: true });

    expect(error).toBeUndefined();
    expect(done.log.join(' ')).toContain('Built 71 component sets');
    // The stale one is still in the list; what matters is that a live page took its place.
    const live = stub.pages.filter((page) => !page.removed && page.name === 'Tag');
    expect(live).toHaveLength(1);
  });

  it('puts exactly one component set on each component page', async () => {
    // A category is a run of pages, not a page holding a run of components: opening Input must
    // not mean scrolling past Switch, Checkbox, Radio and InputNumber to reach it.
    const stub = createStub();
    await stub.run(buildBundle());

    for (const page of stub.pages) {
      const sets = page.children.filter((child) => child.type === 'COMPONENT_SET');
      if (page.name === 'Cover' || page.name.startsWith('——')) {
        // Separators are empty by definition, and the Cover is never touched.
        expect(sets, page.name).toHaveLength(0);
        expect(page.children, page.name).toHaveLength(0);
        continue;
      }
      expect(sets.map((set) => set.name), page.name).toEqual([page.name]);
    }
  });

  it('leaves the icon library at the end, as a shelf rather than a step', async () => {
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    expect(stub.pages[stub.pages.length - 1].name).toBe('Icons Library');
    expect(stub.pages[0].name).toBe('Cover');
  });

  it('spreads a set into a grid instead of stacking every variant on one spot', async () => {
    // combineAsVariants leaves all 60 variants at 0,0 unless the set is told to lay them out.
    const stub = createStub();
    await stub.run(buildBundle());
    const button = stub.componentSet('Button');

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

    const alert = stub.componentSet('Alert');
    const content = alert.children[0].children.find((child) => child.name === 'Content')!;
    expect(content.layoutSizingHorizontal).toBe('FILL');
  });

  it('names each variant the way Figma parses axes', () => {
    // Guard the naming contract itself: Figma derives the property panel from these names.
    const stub = createStub();
    return stub.run(buildBundle()).then(() => {
      const button = stub.componentSet('Button');
      expect(button.children.map((child) => child.name)).toContain('Type=Primary, Danger=False, Size=Large, Disabled=False');
      for (const variant of button.children) {
        expect(variant.name).toMatch(/^Type=\w+, Danger=(True|False), Size=\w+, Disabled=(True|False)$/);
      }
    });
  });

  it('binds the component geometry to Component-tier variables, not to numbers', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const button = stub.componentSet('Button');
    const large = button.children.find((child) => child.name === 'Type=Primary, Danger=False, Size=Large, Disabled=False')!;

    expect(large.boundFields.height).toBe('button/size-lg/height');
    expect(large.boundFields.paddingLeft).toBe('button/size-lg/padding-x');
    expect(large.boundFields.topLeftRadius).toBe('button/base/radius');
    expect(large.boundFields.bottomRightRadius).toBe('button/base/radius');

    const label = large.children.find((child) => child.name === 'Label')!;
    expect(label.boundFields.fontSize).toBe('button/size-lg/font-size');
    expect(label.characters).toBe('Button');
  });

  it('wears a style where one exists and binds the variable where none does', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const button = stub.componentSet('Button');
    const primary = button.children.find((child) => child.name === 'Type=Primary, Danger=False, Size=Middle, Disabled=False')!;

    // A primary button's surface is a colour the style sheet already names, so it wears the style
    // rather than binding the variable underneath it.
    expect(stub.styleName(primary.fillStyleId)).toBe('Color/Action/Primary/Bg');
    expect(primary.fills).toEqual([]);

    // Its label is Medium, and the ramp ships Regular and Bold — so there is no text style to
    // wear, and the bound font size is what carries the size instead.
    const label = primary.children.find((child) => child.name === 'Label')!;
    expect(label.textStyleId).toBe('');
    expect(label.boundFields.fontSize).toBe('button/base/font-size');

    const dashed = button.children.find((child) => child.name === 'Type=Dashed, Danger=False, Size=Middle, Disabled=False')!;
    expect(dashed.dashPattern).toEqual([4, 4]);
    expect(stub.styleName(dashed.strokeStyleId)).toBe('Color/Border/Default');

    const link = button.children.find((child) => child.name === 'Type=Link, Danger=False, Size=Middle, Disabled=False')!;
    expect(link.fills).toEqual([]);
    expect(link.strokes).toEqual([]);
    expect(link.fillStyleId).toBe('');
  });

  it('never bakes a colour in: every paint is a style or a bound variable', async () => {
    // The rule the style pass must not weaken. A literal colour with neither a style nor a
    // binding is a value nothing can change from one place.
    const stub = createStub();
    await stub.run(buildBundle());

    const offenders: string[] = [];
    for (const page of stub.pages) {
      for (const set of page.children.filter((child) => child.type === 'COMPONENT_SET')) {
        for (const variant of set.children) {
          for (const node of [variant, ...variant.findAll(() => true)]) {
            // An icon instance arrives already coloured by the component it instantiates.
            if (node.type === 'INSTANCE' || node.type === 'VECTOR') continue;
            if (node.fills.length > 0 && !node.fillStyleId && !(node.fills[0] as StubPaint).boundVariables) {
              offenders.push(`${set.name}/${variant.name}/${node.name} fill`);
            }
            if (node.strokes.length > 0 && !node.strokeStyleId && !(node.strokes[0] as StubPaint).boundVariables) {
              offenders.push(`${set.name}/${variant.name}/${node.name} stroke`);
            }
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('binds a component icon slot to the icon library, when the library is there', async () => {
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    const button = stub.componentSet('Button');
    const slot = button.children[0].children.find((child) => child.name === 'Icon')!;

    // A real instance of the icon that plays the role, not a placeholder box.
    expect(slot.type).toBe('INSTANCE');
    expect(slot.mainComponent?.name).toBe('Phosphor/24/plus');
    // Its size still comes from the button's own icon-size token.
    expect(slot.boundFields.width).toBe('button/size-lg/icon-size');
    // And it still ships hidden behind the boolean.
    expect(slot.visible).toBe(false);

    const swap = button.componentProperties!.Icon;
    expect(swap.type).toBe('INSTANCE_SWAP');
    // Unpublished, so the component has no key yet and the id is what names it.
    expect(swap.defaultValue).toBe(stub.iconComponent('Phosphor/24/plus').id);
    expect(slot.componentPropertyReferences!.mainComponent).toMatch(/^Icon#/);
  });

  it('names a swap default by key once the file has one', async () => {
    // A key survives the component being rebuilt and an id does not, so the key is preferred
    // wherever it exists — the id is the fallback for the unpublished file, not the norm.
    const stub = createStub({ published: true });
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    const icon = stub.iconComponent('Phosphor/24/plus');
    expect(icon.key).not.toBe('');
    expect(stub.componentSet('Button').componentProperties!.Icon.defaultValue).toBe(icon.key);
  });

  it('adds every swap property an unpublished file asks for', async () => {
    // The whole crop failed on the first real import: an empty key is not a component, and Figma
    // rejects it in terms of the property type rather than the value, so nothing pointed at the
    // cause. Every set that declares a swap must come back with it.
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    const { done } = await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    expect(done.warnings.join(' ')).not.toContain('incompatible with component property type');
    for (const [set, property] of [
      ['Button', 'Icon'],
      ['Input', 'Prefix'],
      ['Modal', 'Cancel'],
      ['Modal', 'Confirm'],
      ['Form', 'Control'],
      ['Menu', 'Icon'],
      ['Dropdown', 'Icon'],
      ['Drawer', 'Submit'],
      ['Popconfirm', 'Confirm']
    ] as const) {
      expect(Object.keys(stub.componentSet(set).componentProperties!), `${set}/${property}`).toContain(property);
    }
  });

  it('nests one component inside another, built in dependency order', async () => {
    // The capability that unlocks Modal, Select, Pagination and the rest: a slot that holds an
    // instance of another *component set*, not just an icon.
    const stub = createStub();
    await stub.run(buildBundle());

    const modal = stub.componentSet('Modal');
    const withFooter = modal.children.find((variant) => variant.name.startsWith('Footer=True'))!;
    const footer = withFooter.children.find((child) => child.name === 'Footer')!;
    const actions = footer.children;

    expect(actions.map((action) => action.type)).toEqual(['INSTANCE', 'INSTANCE']);
    expect(actions[0].mainComponent?.name).toBe('Type=Default, Danger=False, Size=Middle, Disabled=False');
    expect(actions[1].mainComponent?.name).toBe('Type=Primary, Danger=False, Size=Middle, Disabled=False');
    // And it is a Button variant, not some other set that happens to share a variant name.
    expect(actions[0].mainComponent?.parent?.name).toBe('Button');
  });

  it('wraps a real Input inside a Form item, at the status the item is showing', async () => {
    // The second shape of nesting: not a leaf like an icon or a button, but the control the
    // component exists to wrap. A form that restated the input tokens would drift from Input.
    const stub = createStub();
    await stub.run(buildBundle());

    const form = stub.componentSet('Form');
    const errorRow = form.children.find((variant) => variant.name.includes('Status=Error'))!;
    const field = errorRow.children
      .find((child) => child.name === 'Control')!
      .children.find((child) => child.name === 'Field')!;

    expect(field.type).toBe('INSTANCE');
    expect(field.mainComponent?.parent?.name).toBe('Input');
    expect(field.mainComponent?.name).toBe('Size=Middle, Status=Error, Disabled=False');
    // And it is swappable, so a form item can wrap a Select instead.
    expect(field.componentPropertyReferences!.mainComponent).toMatch(/^Control#/);
  });

  it('offers each nested action as a swap', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const modal = stub.componentSet('Modal');
    expect(Object.keys(modal.componentProperties!)).toContain('Cancel');
    expect(modal.componentProperties!.Cancel.type).toBe('INSTANCE_SWAP');

    const footer = modal.children
      .find((variant) => variant.name.startsWith('Footer=True'))!
      .children.find((child) => child.name === 'Footer')!;
    expect(footer.children[0].componentPropertyReferences!.mainComponent).toMatch(/^Cancel#/);
  });

  it('gives each alert type the icon that means it', async () => {
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    const alert = stub.componentSet('Alert');
    const iconOf = (variantName: string) =>
      alert.children
        .find((child) => child.name.startsWith(variantName))!
        .children.find((child) => child.name === 'Icon')!.mainComponent?.name;

    expect(iconOf('Type=Success')).toBe('Phosphor/24/check-circle');
    expect(iconOf('Type=Warning')).toBe('Phosphor/24/warning');
  });

  it('keeps the placeholder, and stays quiet, when the icons were never imported', async () => {
    // Importing the icons is a choice. Falling back is the supported other half of it, not a
    // fault, so it must not bury the run in warnings.
    const stub = createStub();
    const { done } = await stub.run(await buildBundleWithIcons());

    const slot = stub.componentSet('Button').children[0].children.find((child) => child.name === 'Icon')!;

    expect(slot.type).toBe('FRAME');
    expect(done.warnings.join(' ')).not.toContain('Icons Library page');
  });

  it('adds the text and boolean properties to the set, attached to real layers', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const button = stub.componentSet('Button');
    // Without an Icons Library in the file there is nothing to swap to, so the set declares the
    // two properties that still work and leaves the swap out rather than offering a dead control.
    expect(Object.keys(button.componentProperties!)).toEqual(['Label', 'Show icon', 'Loading']);
    expect(button.componentProperties!['Show icon'].defaultValue).toBe(false);

    const variant = button.children[0];
    const label = variant.children.find((child) => child.name === 'Label')!;
    const icon = variant.children.find((child) => child.name === 'Icon')!;
    expect(label.componentPropertyReferences!.characters).toMatch(/^Label#/);
    expect(icon.componentPropertyReferences!.visible).toMatch(/^Show icon#/);
    // The icon ships hidden; the boolean property is what reveals it.
    expect(icon.visible).toBe(false);
  });

  it('keeps a text-root component as a real text layer', async () => {
    const stub = createStub();
    await stub.run(buildBundle());

    const typography = stub.componentSet('Typography');
    const variant = typography.children.find((child) => child.name === 'Type=Default, Strong=False')!;
    const text = variant.children.find((child) => child.name === 'Text')!;

    expect(text.type).toBe('TEXT');
    expect(text.characters).toBe('Text');
    expect(text.componentPropertyReferences!.characters).toMatch(/^Text#/);
  });

  it('keeps an instance-root component as a real instance layer', async () => {
    const stub = createStub();
    const bundle = await buildBundleWithIcons();
    await stub.run({ ...bundle, importIcons: true, iconSets: ['phosphor'] });

    const rate = stub.componentSet('Rate');
    const variant = rate.children.find((child) => child.name === 'Filled=True, Disabled=False')!;
    const star = variant.children.find((child) => child.name === 'Star')!;

    expect(star.type).toBe('INSTANCE');
    expect(star.mainComponent?.name).toBe('Phosphor/24/star');
    expect(variant.boundFields.width).toBe('rate/base/icon-size');
    expect(variant.boundFields.height).toBe('rate/base/icon-size');
  });

  it('leaves an existing component set alone unless the run asks to replace it', async () => {
    const stub = createStub();
    await stub.run(buildBundle());
    const page = stub.pages.find((candidate) => candidate.name === 'Button')!;
    const before = page.children.filter((child) => child.type === 'COMPONENT_SET').length;

    const second = await stub.run(buildBundle());
    expect(second.done.warnings.join(' ')).toContain('already on the Button page');
    expect(page.children.filter((child) => child.type === 'COMPONENT_SET')).toHaveLength(before);
    expect(second.done.log.join(' ')).toContain('Built 0 component sets');
  });

  it('replaces the set when the run asks, without leaving the old one behind', async () => {
    const stub = createStub();
    await stub.run(buildBundle());
    const page = stub.pages.find((candidate) => candidate.name === 'Button')!;

    const bundle = buildBundle() as Record<string, unknown>;
    bundle.replaceComponents = true;
    const { done } = await stub.run(bundle);

    expect(done.log.join(' ')).toContain('Built 71 component sets');
    // One set per page now, and the rebuilt one replaced the old rather than joining it.
    expect(page.children.filter((child) => child.type === 'COMPONENT_SET').map((set) => set.name)).toEqual(['Button']);
    for (const name of ["Alert", "Anchor", "Avatar", "Badge", "Breadcrumb", "Calendar", "Card", "Carousel", "Cascader", "Checkbox", "Collapse", "Comment", "DatePicker", "Descriptions", "Divider", "Drawer", "Dropdown", "Empty", "FloatButton", "Form", "Image", "Input", "InputNumber", "List", "Menu", "Message", "Modal", "Notification", "PageHeader", "Pagination", "Popconfirm", "Popover", "Progress", "QRCode", "Radio", "Rate", "Result", "Segmented", "Select", "Skeleton", "Slider", "Spin", "Statistic", "Steps", "Switch", "Table", "Tabs", "Tag", "TimePicker", "Timeline", "Tooltip", "Tour", "Transfer", "Tree", "TreeSelect", "Typography", "Upload"]) {
      expect(stub.componentSet(name).name, name).toBe(name);
    }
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
