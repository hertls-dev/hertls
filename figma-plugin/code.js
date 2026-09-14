/**
 * Hertls Variable Import — main thread.
 *
 * Consumes the bundle the studio's download button produces: a manifest.json listing
 * collections -> modes -> filenames, one DTCG file per (collection, mode), and a styles.json
 * holding the right-panel Paint / Text / Effect / Grid styles with their variable bindings.
 *
 * Three passes, because each depends on the one before:
 *   pass 1 — every collection, mode and variable, with literal values only
 *   pass 2 — alias values, resolved against the full name -> variable map
 *   pass 3 — styles, which bind to the variables the first two passes created
 *
 * Re-running is an update, not a duplicate: collections match by name, modes by name,
 * variables by name within their collection, styles by name within their kind.
 */

figma.showUI(__html__, { width: 460, height: 560 });

/** Figma rejects an unknown scope outright, so anything off this list is dropped with a warning. */
const VALID_SCOPES = new Set([
  'ALL_SCOPES',
  'TEXT_CONTENT',
  'CORNER_RADIUS',
  'WIDTH_HEIGHT',
  'GAP',
  'ALL_FILLS',
  'FRAME_FILL',
  'SHAPE_FILL',
  'TEXT_FILL',
  'STROKE_COLOR',
  'STROKE_FLOAT',
  'EFFECT_FLOAT',
  'EFFECT_COLOR',
  'OPACITY',
  'FONT_FAMILY',
  'FONT_STYLE',
  'FONT_WEIGHT',
  'FONT_SIZE',
  'LINE_HEIGHT',
  'LETTER_SPACING',
  'PARAGRAPH_SPACING',
  'PARAGRAPH_INDENT'
]);

/**
 * Map key for anything addressed by a pair of names — a variable by collection and name, a style
 * by kind and name. Two collections may legitimately hold the same variable name, and JSON-encoding
 * the pair keeps the key unambiguous whatever characters a name contains.
 */
function keyFor(scope, name) {
  return JSON.stringify([scope, name]);
}

/** The one file in the bundle that is not DTCG: right-panel styles and their bindings. */
const STYLES_FILENAME = 'styles.json';

const DTCG_TO_FIGMA_TYPE = {
  color: 'COLOR',
  number: 'FLOAT',
  string: 'STRING',
  boolean: 'BOOLEAN'
};

const ICON_FONT_VARIABLE_PREFIX = 'icon-family/';
const TEXT_NODE_UNBINDABLE_FIELDS = new Set(['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom']);

function hexToRgba(hex) {
  const clean = String(hex).trim().replace(/^#/, '');
  const expand = clean.length === 3 || clean.length === 4 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(expand)) return null;
  const channel = (offset) => parseInt(expand.slice(offset, offset + 2), 16) / 255;
  return {
    r: channel(0),
    g: channel(2),
    b: channel(4),
    a: expand.length === 8 ? channel(6) : 1
  };
}

function isAlias(value) {
  return typeof value === 'string' && /^\{.+\}$/.test(value);
}

/** `{color.neutral.1}` is the Figma variable named `color/neutral/1`. */
function aliasToVariableName(value) {
  return value.slice(1, -1).split('.').join('/');
}

/** Walks a DTCG tree and yields one entry per leaf, with the slash-joined variable name. */
function collectLeaves(node, path, out) {
  if (node === null || typeof node !== 'object') return out;
  if ('$value' in node) {
    out.push({ name: path.join('/'), leaf: node });
    return out;
  }
  for (const key of Object.keys(node)) {
    if (key.charAt(0) === '$') continue;
    collectLeaves(node[key], path.concat(key), out);
  }
  return out;
}

function leafScopes(leaf, warn) {
  const extensions = leaf.$extensions || {};
  const figmaExtension = extensions['com.figma'] || {};
  const scopes = Array.isArray(figmaExtension.scopes) ? figmaExtension.scopes : [];
  const valid = scopes.filter((scope) => VALID_SCOPES.has(scope));
  if (valid.length !== scopes.length) {
    warn('Dropped unknown scopes on ' + scopes.filter((scope) => !VALID_SCOPES.has(scope)).join(', '));
  }
  return valid;
}

function leafCodeSyntax(leaf) {
  const extensions = leaf.$extensions || {};
  if (typeof extensions.codeSyntax !== 'string') return null;
  const platform = extensions.codeSyntaxPlatform === 'ANDROID' || extensions.codeSyntaxPlatform === 'iOS'
    ? extensions.codeSyntaxPlatform
    : 'WEB';
  return { platform: platform, value: extensions.codeSyntax };
}

async function findOrCreateCollection(name, existing) {
  const match = existing.find((collection) => collection.name === name);
  if (match) return match;
  return figma.variables.createVariableCollection(name);
}

/**
 * Figma seeds every new collection with one unnamed mode, so the first manifest mode renames
 * it rather than adding a second. Extra modes are a paid-plan feature — a throw here is a plan
 * limit, not a bad bundle, and is reported as such.
 */
function syncModes(collection, modeNames) {
  const modeIdByName = {};
  modeNames.forEach((modeName, index) => {
    const existing = collection.modes.find((mode) => mode.name === modeName);
    if (existing) {
      modeIdByName[modeName] = existing.modeId;
      return;
    }
    if (index === 0 && collection.modes.length === 1) {
      collection.renameMode(collection.modes[0].modeId, modeName);
      modeIdByName[modeName] = collection.modes[0].modeId;
      return;
    }
    try {
      modeIdByName[modeName] = collection.addMode(modeName);
    } catch (error) {
      throw new Error(
        'Could not add mode "' + modeName + '" to collection "' + collection.name +
        '". Figma limits modes per collection by plan (Starter: 1, Professional: 4). Original error: ' +
        (error && error.message ? error.message : String(error))
      );
    }
  });
  return modeIdByName;
}

/**
 * Figma's own name for a style's variable-bindable field. The studio writes the path it uses
 * internally (`paints[0].color`), which is the same thing said differently.
 */
function parseBindingProperty(property) {
  if (property === 'paints[0].color') return { on: 'paint', field: 'color' };
  const effect = /^effects\[0\]\.(color|radius|spread|offsetX|offsetY)$/.exec(property);
  if (effect) return { on: 'effect', field: effect[1] };
  if (/^(fontSize|lineHeight|letterSpacing|paragraphSpacing|paragraphIndent|fontFamily|fontStyle)$/.test(property)) {
    return { on: 'text', field: property };
  }
  return null;
}

/** Figma wants a length object on a text style, not a bare number. */
function toTextLength(value) {
  return { value: value, unit: 'PIXELS' };
}

function buildEffect(definition) {
  const source = definition.effect || {};
  const isShadow = source.type === 'DROP_SHADOW' || source.type === 'INNER_SHADOW';
  if (!isShadow) {
    return { type: source.type, radius: Number(source.radius) || 0, visible: true };
  }
  return {
    type: source.type,
    color: hexToRgba(source.color) || { r: 0, g: 0, b: 0, a: 0.1 },
    offset: source.offset || { x: 0, y: 0 },
    radius: Number(source.radius) || 0,
    spread: Number(source.spread) || 0,
    visible: true,
    blendMode: 'NORMAL'
  };
}

/**
 * A CENTER-aligned grid rejects an offset and requires a section size; a STRETCH-aligned one is
 * the other way round. Figma throws on the wrong combination, so the shape is built per alignment
 * rather than by copying every key across.
 */
function buildLayoutGrid(definition, warn) {
  const source = definition.layoutGrid || {};
  const grid = { pattern: source.pattern, visible: true };
  if (source.pattern === 'GRID') {
    grid.sectionSize = Number(source.sectionSize) || 8;
    return grid;
  }

  grid.alignment = source.alignment || 'STRETCH';
  grid.count = Number(source.count) || 1;
  grid.gutterSize = Number(source.gutterSize) || 0;
  if (grid.alignment === 'STRETCH') {
    grid.offset = Number(source.offset) || 0;
  } else {
    grid.sectionSize = Number(source.sectionSize) || Number(source.gutterSize) || 8;
    if (source.offset !== undefined && grid.alignment === 'CENTER') {
      warn('Grid style "' + definition.name + '" is CENTER aligned, so its offset was dropped — Figma rejects the pair.');
    } else if (source.offset !== undefined) {
      grid.offset = Number(source.offset);
    }
  }
  return grid;
}

async function findOrCreateStyle(kind, name, existingByKind) {
  const existing = existingByKind[kind].find((style) => style.name === name);
  if (existing) return { style: existing, created: false };
  const created =
    kind === 'PAINT'
      ? figma.createPaintStyle()
      : kind === 'TEXT'
        ? figma.createTextStyle()
        : kind === 'EFFECT'
          ? figma.createEffectStyle()
          : figma.createGridStyle();
  created.name = name;
  existingByKind[kind].push(created);
  return { style: created, created: true };
}

/**
 * Styles, and the bindings that give the colour styles their actual value. Runs after the variable
 * passes because every binding resolves against a variable this import just created.
 *
 * Grid styles take no bindings: Figma exposes no binding API for them, so their numbers are copied
 * as literals and the Spec Gate is what keeps them in step with Spacing.
 */
async function importStyles(file, resolveVariable, warn, post) {
  const existingByKind = {
    PAINT: await figma.getLocalPaintStylesAsync(),
    TEXT: await figma.getLocalTextStylesAsync(),
    EFFECT: await figma.getLocalEffectStylesAsync(),
    GRID: await figma.getLocalGridStylesAsync()
  };

  const styleByKindAndName = new Map();
  let created = 0;
  let updated = 0;

  const groups = [
    { kind: 'PAINT', items: file.paint || [] },
    { kind: 'TEXT', items: file.text || [] },
    { kind: 'EFFECT', items: file.effect || [] },
    { kind: 'GRID', items: file.grid || [] }
  ];

  for (const group of groups) {
    if (group.items.length === 0) continue;
    post('Styles — ' + group.items.length + ' ' + group.kind.toLowerCase());

    for (const definition of group.items) {
      const found = await findOrCreateStyle(group.kind, definition.name, existingByKind);
      const style = found.style;
      if (found.created) created += 1;
      else updated += 1;
      styleByKindAndName.set(keyFor(group.kind, definition.name), style);
      if (typeof definition.description === 'string') style.description = definition.description;

      if (group.kind === 'PAINT') {
        // A bound paint still needs a literal underneath: the binding replaces what is displayed,
        // not what is stored, and an unbound style with no paint is invisible in the panel.
        style.paints = [{ type: 'SOLID', color: hexToRgba(definition.color) || { r: 0.5, g: 0.5, b: 0.5, a: 1 }, opacity: 1 }];
      } else if (group.kind === 'TEXT') {
        const fontName = { family: definition.fontFamily, style: definition.fontStyle };
        try {
          await figma.loadFontAsync(fontName);
          style.fontName = fontName;
        } catch (error) {
          warn(
            'Font "' + definition.fontFamily + ' ' + definition.fontStyle + '" is not available in this file, so "' +
            definition.name + '" kept its current typeface.'
          );
          // Figma refuses to set metrics on a style whose *current* font is unloaded, so the
          // fallback still has to be loaded before size and spacing can be applied.
          try {
            await figma.loadFontAsync(style.fontName);
          } catch (fallbackError) {
            // Handled below: the metric writes are what actually report the failure.
          }
        }
        try {
          style.fontSize = Number(definition.fontSize);
          style.lineHeight = toTextLength(Number(definition.lineHeight));
          if (definition.letterSpacing !== undefined) style.letterSpacing = toTextLength(Number(definition.letterSpacing));
        } catch (error) {
          warn(
            'Could not apply size or spacing to "' + definition.name + '" because no font was loadable: ' +
            (error && error.message ? error.message : String(error))
          );
        }
      } else if (group.kind === 'EFFECT') {
        style.effects = [buildEffect(definition)];
      } else {
        style.layoutGrids = [buildLayoutGrid(definition, warn)];
      }
    }
  }

  let bound = 0;
  for (const binding of file.bindings || []) {
    const style = styleByKindAndName.get(keyFor(binding.styleKind, binding.styleName));
    if (!style) {
      warn('Binding names style "' + binding.styleName + '" (' + binding.styleKind + '), which is not in styles.json.');
      continue;
    }
    const variable = resolveVariable(binding.collection, binding.variable);
    if (!variable) {
      warn('Binding on "' + binding.styleName + '" points at variable "' + binding.variable + '", which does not exist.');
      continue;
    }
    const target = parseBindingProperty(binding.property);
    if (!target) {
      warn('Unsupported binding property "' + binding.property + '" on "' + binding.styleName + '".');
      continue;
    }

    try {
      if (target.on === 'paint') {
        style.paints = [figma.variables.setBoundVariableForPaint(style.paints[0], target.field, variable)];
      } else if (target.on === 'effect') {
        style.effects = [figma.variables.setBoundVariableForEffect(style.effects[0], target.field, variable)];
      } else {
        style.setBoundVariable(target.field, variable);
      }
      bound += 1;
    } catch (error) {
      warn(
        'Could not bind ' + binding.property + ' on "' + binding.styleName + '": ' +
        (error && error.message ? error.message : String(error))
      );
    }
  }

  return { created: created, updated: updated, bound: bound };
}

/**
 * Loads every font the import could touch, before anything is written.
 *
 * Writing a FONT_FAMILY variable is not an inert value change: Figma re-renders every text bound
 * to it, and re-rendering requires the font to be loaded, so `setValueForMode` throws with
 * "unloaded font" long before the styles pass runs. The fonts at risk are the ones the bundle
 * asks for *and* the ones already on the file's text styles, since those are what get re-rendered.
 */
/**
 * One variable failing to take a value should cost that variable, not the other 356. Figma rejects
 * a write for reasons the bundle cannot see from here — a font that is not installed, a value a
 * scope will not accept — so the failure is reported against the variable and the run continues.
 */
function writeValue(variable, modeId, value, variableName, modeName, warn) {
  try {
    variable.setValueForMode(modeId, value);
    return true;
  } catch (error) {
    warn(
      'Figma rejected the value for ' + variableName + (modeName ? ' in mode "' + modeName + '"' : '') + ': ' +
      (error && error.message ? error.message : String(error))
    );
    return false;
  }
}

async function preloadFonts(bundle, warn, post) {
  const families = new Set();
  const reportableFamilies = new Set();
  const iconTokenFamilies = new Set();
  const explicit = [];
  const files = bundle.files || {};

  const stylesFile = files[STYLES_FILENAME];
  for (const definition of (stylesFile && stylesFile.text) || []) {
    if (!definition.fontFamily) continue;
    families.add(definition.fontFamily);
    reportableFamilies.add(definition.fontFamily);
    explicit.push({ family: definition.fontFamily, style: definition.fontStyle || 'Regular' });
  }

  const componentsFile = files[COMPONENTS_FILENAME];
  for (const set of (componentsFile && componentsFile.sets) || []) {
    for (const variant of set.variants || []) {
      const walk = (node) => {
        if (node.type === 'TEXT' && node.fontFamily) {
          families.add(node.fontFamily);
          reportableFamilies.add(node.fontFamily);
          explicit.push({ family: node.fontFamily, style: node.fontStyle || 'Regular' });
        }
        for (const child of node.children || []) walk(child);
      };
      walk(variant.node);
    }
  }

  for (const filename of Object.keys(files)) {
    if (filename === STYLES_FILENAME || filename === COMPONENTS_FILENAME || filename === ICONS_FILENAME) continue;
    for (const item of collectLeaves(files[filename], [], [])) {
      const leaf = item.leaf;
      if (leaf.$type !== 'string' || isAlias(leaf.$value)) continue;
      const figmaExtension = (leaf.$extensions || {})['com.figma'] || {};
      const scopes = figmaExtension.scopes || [];
      if (scopes.indexOf('FONT_FAMILY') !== -1 && typeof leaf.$value === 'string') {
        families.add(leaf.$value);
        if (item.name.indexOf(ICON_FONT_VARIABLE_PREFIX) === 0) {
          iconTokenFamilies.add(leaf.$value);
        } else {
          reportableFamilies.add(leaf.$value);
        }
      }
    }
  }

  for (const style of await figma.getLocalTextStylesAsync()) {
    if (!style.fontName || !style.fontName.family) continue;
    families.add(style.fontName.family);
    reportableFamilies.add(style.fontName.family);
    explicit.push(style.fontName);
  }

  if (families.size === 0) return { unavailableIconFamilies: new Set() };

  // Every weight of a wanted family, because a style in the file may use one the bundle never names.
  const wanted = [];
  const seen = new Set();
  const add = (fontName) => {
    const key = keyFor(fontName.family, fontName.style);
    if (seen.has(key)) return;
    seen.add(key);
    wanted.push(fontName);
  };
  const installed = new Set();
  for (const entry of await figma.listAvailableFontsAsync()) {
    installed.add(entry.fontName.family);
    if (families.has(entry.fontName.family)) add(entry.fontName);
  }
  for (const fontName of explicit) add(fontName);

  // A family the file does not have at all never reaches the loop below, so without this it would
  // fail later as a bare "unloaded font" against whichever variable happened to carry it. Icon
  // fonts are the common case: they arrive as a token long before anyone installs the typeface.
  const absent = [...reportableFamilies].filter((family) => !installed.has(family));
  if (absent.length > 0) {
    warn(
      'These families are named by the bundle but are not installed for this file: ' +
      absent.join(', ') +
      '. Install them locally, or their variables keep whatever value they already had.'
    );
  }

  let loaded = 0;
  const missing = [];
  for (const fontName of wanted) {
    try {
      await figma.loadFontAsync(fontName);
      loaded += 1;
    } catch (error) {
      missing.push(fontName.family + ' ' + fontName.style);
    }
  }
  if (missing.length > 0) {
    warn('These fonts are not available in this file and were skipped: ' + missing.join(', ') + '.');
  }
  const arrived = [...families].filter((family) => installed.has(family));
  post(
    'Loaded ' + loaded + ' font ' + (loaded === 1 ? 'style' : 'styles') +
    (arrived.length > 0 ? ' for ' + arrived.join(', ') : '')
  );
  return {
    unavailableIconFamilies: new Set([...iconTokenFamilies].filter((family) => !installed.has(family)))
  };
}


/** The one file that describes components rather than tokens. */
const COMPONENTS_FILENAME = 'components.json';
const ICONS_FILENAME = 'icons.json';

const ALIGN = { MIN: 'MIN', CENTER: 'CENTER', MAX: 'MAX', SPACE_BETWEEN: 'SPACE_BETWEEN' };

/** Figma has no bindable `cornerRadius`; the four corners bind individually. */
const CORNER_FIELDS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];

function bindField(node, field, variable, label, warn) {
  try {
    node.setBoundVariable(field, variable);
    return true;
  } catch (error) {
    warn('Could not bind ' + field + ' on ' + label + ': ' + (error && error.message ? error.message : String(error)));
    return false;
  }
}

/**
 * A paint bound to a variable still needs a literal underneath — the binding replaces what is
 * displayed, not what is stored — so every fill starts as a mid grey and is then bound.
 */
function boundPaint(variable, label, warn) {
  const paint = { type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 }, opacity: 1 };
  try {
    return figma.variables.setBoundVariableForPaint(paint, 'color', variable);
  } catch (error) {
    warn('Could not bind the colour on ' + label + ': ' + (error && error.message ? error.message : String(error)));
    return paint;
  }
}

/**
 * Builds one node of a variant, depth first. The spec arrives fully resolved — the studio expanded
 * the variant matrix — so there is no conditional logic here beyond what Figma's own API requires
 * about ordering: layout mode before sizing, sizing before resize, font loaded before characters.
 */
/**
 * Resize first, then sizing mode. `resize()` pins a node to FIXED, so doing it the other way round
 * quietly undoes a HUG the spec asked for.
 */
const loadedFontKeys = new Set();

async function loadFontOnce(fontName) {
  const key = keyFor(fontName.family, fontName.style);
  if (loadedFontKeys.has(key)) return;
  await figma.loadFontAsync(fontName);
  loadedFontKeys.add(key);
}

function applySizing(node, spec, warn) {
  if (spec.width !== undefined || spec.height !== undefined) {
    node.resize(spec.width === undefined ? node.width : spec.width, spec.height === undefined ? node.height : spec.height);
  }
  if (!spec.layout) return;
  try {
    node.layoutSizingHorizontal = spec.layout.horizontalSizing;
    node.layoutSizingVertical = spec.layout.verticalSizing;
  } catch (error) {
    warn('Could not set sizing on ' + spec.name + ': ' + (error && error.message ? error.message : String(error)));
  }
}

/**
 * The right-panel styles, by name, so a node can wear one instead of binding the variable under it.
 *
 * A style is what a designer sees and can change in one place, and it resolves to the same variable
 * anyway — so it wins wherever the spec says one exists. The variable stays the answer for every
 * value no style covers, which is most of the component tier.
 */
async function indexStyles() {
  const index = { paint: new Map(), text: new Map(), effect: new Map() };
  for (const style of await figma.getLocalPaintStylesAsync()) index.paint.set(style.name, style);
  for (const style of await figma.getLocalTextStylesAsync()) index.text.set(style.name, style);
  for (const style of await figma.getLocalEffectStylesAsync()) index.effect.set(style.name, style);
  return index;
}

async function applyStyle(node, setter, style, label, warn) {
  try {
    await node[setter](style.id);
    return true;
  } catch (error) {
    warn('Could not put "' + style.name + '" on ' + label + ': ' + (error && error.message ? error.message : String(error)));
    return false;
  }
}

async function renderNode(spec, resolveVariable, warn, propertyNodes, icons, styles) {
  let node;

  // An icon slot is an instance of the Icons Library component that plays its role — when that
  // library is in the file. Without it the slot stays the placeholder box it has always been,
  // which is what makes importing the icons optional rather than a prerequisite.
  const iconMain = spec.instanceOf && icons ? icons.get(spec.instanceOf) : null;
  // An empty index means nothing instantiable is in the file yet, which is a supported choice
  // rather than a fault — the slot falls back quietly. A *populated* index missing one key is
  // worth saying: that one is a spec naming something that should be there and is not.
  if (spec.instanceOf && !iconMain && shouldWarnAboutMissing(icons, spec.instanceOf)) {
    warn('"' + spec.instanceOf + '" is not in this file, so ' + spec.name + ' kept its placeholder.');
  }

  if (iconMain) {
    node = iconMain.createInstance();
  } else if (spec.type === 'TEXT') {
    node = figma.createText();
    const fontName = { family: spec.fontFamily, style: spec.fontStyle || 'Regular' };
    try {
      // Every text node in 134 variants asked for the same two faces. The load is idempotent but
      // each await is still a trip through the scheduler, so the answer is remembered.
      await loadFontOnce(fontName);
      node.fontName = fontName;
    } catch (error) {
      warn('Font "' + fontName.family + ' ' + fontName.style + '" is unavailable, so "' + spec.name + '" kept the default face.');
    }
    node.characters = spec.characters || '';
  } else {
    node = figma.createFrame();
    if (spec.layout) {
      node.layoutMode = spec.layout.direction;
      node.primaryAxisAlignItems = ALIGN[spec.layout.justify] || 'MIN';
      node.counterAxisAlignItems = ALIGN[spec.layout.align] || 'MIN';
      node.clipsContent = false;
    }
  }

  node.name = spec.name;

  for (const child of spec.children || []) {
    const rendered = await renderNode(child, resolveVariable, warn, propertyNodes, icons, styles);
    node.appendChild(rendered);
    // Sizing waits for the append: FILL is only legal on a node that is *already* a child of an
    // auto-layout frame, so setting it while the node is still loose threw on every Alert.
    applySizing(rendered, child, warn);
  }

  // An instance arrives already drawn and already coloured; repainting it with the placeholder's
  // fill would flatten the icon into a solid block. Its size binding and its default visibility
  // still apply, so only the paint is skipped.
  // A style first, the variable it wraps second. Both end at the same value; the style is the one
  // a designer can find in the right panel.
  const fillStyle = styles && spec.fills && spec.fills[0] ? styles.paint.get(spec.fills[0].style) : null;
  const strokeStyle = styles && spec.strokes && spec.strokes[0] ? styles.paint.get(spec.strokes[0].style) : null;
  const wornFill = !iconMain && fillStyle ? await applyStyle(node, 'setFillStyleIdAsync', fillStyle, spec.name, warn) : false;
  const wornStroke =
    !iconMain && strokeStyle ? await applyStyle(node, 'setStrokeStyleIdAsync', strokeStyle, spec.name, warn) : false;

  const fills = [];
  for (const paint of iconMain || wornFill ? [] : spec.fills || []) {
    const variable = paint.variable && resolveVariable(paint.variable);
    if (!variable) {
      if (paint.variable) warn('Component variable "' + paint.variable + '" does not exist; ' + spec.name + ' has no fill.');
      continue;
    }
    fills.push(boundPaint(variable, spec.name, warn));
  }
  if (!iconMain && !wornFill) node.fills = fills;

  const strokes = [];
  for (const paint of iconMain || wornStroke ? [] : spec.strokes || []) {
    const variable = paint.variable && resolveVariable(paint.variable);
    if (!variable) {
      if (paint.variable) warn('Component variable "' + paint.variable + '" does not exist; ' + spec.name + ' has no stroke.');
      continue;
    }
    strokes.push(boundPaint(variable, spec.name, warn));
  }
  if (!iconMain && !wornStroke) node.strokes = strokes;
  if (strokes.length > 0 && spec.fixed && spec.fixed.strokeWeight !== undefined) node.strokeWeight = spec.fixed.strokeWeight;
  // Glyph geometry — a tick, a bar, a radio dot — is drawn, not spaced, so it carries a
  // literal radius no token would ever describe.
  if (spec.fixed && spec.fixed.cornerRadius !== undefined) node.cornerRadius = spec.fixed.cornerRadius;
  if (spec.dashPattern) node.dashPattern = spec.dashPattern;

  // Elevation is a style or nothing: Figma has no field to bind a level to.
  const effectStyle = styles && spec.effectStyle ? styles.effect.get(spec.effectStyle) : null;
  if (effectStyle) await applyStyle(node, 'setEffectStyleIdAsync', effectStyle, spec.name, warn);

  const textStyle = styles && spec.textStyle ? styles.text.get(spec.textStyle) : null;
  const wornText = textStyle ? await applyStyle(node, 'setTextStyleIdAsync', textStyle, spec.name, warn) : false;

  for (const field of Object.keys(spec.bind || {})) {
    const variableName = spec.bind[field];
    if (!variableName) continue;
    // Older component exports put label padding on text nodes. Figma cannot bind padding there,
    // and the surrounding auto-layout frame already owns that spacing.
    if (node.type === 'TEXT' && TEXT_NODE_UNBINDABLE_FIELDS.has(field)) continue;
    // The style already carries the size, and binding it again would fight the style.
    if (wornText && field === 'fontSize') continue;
    const variable = resolveVariable(variableName);
    if (!variable) {
      warn('Component variable "' + variableName + '" does not exist, so ' + spec.name + '.' + field + ' is unbound.');
      continue;
    }
    if (field === 'cornerRadius') {
      for (const corner of CORNER_FIELDS) bindField(node, corner, variable, spec.name, warn);
    } else {
      bindField(node, field, variable, spec.name, warn);
    }
  }

  if (spec.visible === false) node.visible = false;
  if (spec.componentProperty) {
    propertyNodes.push({ node: node, property: spec.componentProperty });
  }
  if (spec.swapProperty && iconMain) {
    propertyNodes.push({ node: node, property: { name: spec.swapProperty.name, type: 'INSTANCE_SWAP' } });
  }

  return node;
}

function variantName(variant, axes) {
  return axes.map((axis) => axis.name + '=' + variant[axis.name]).join(', ');
}

/**
 * A node's name, or `''` when the node is no longer in the document.
 *
 * `figma.root.children` and `findAll` can hand back a node that has since been removed — a page a
 * collaborator deleted, a component a previous run replaced — and reading anything but `removed`
 * on one of those throws `in get_name: The node with id "89:11552" does not exist`. That threw out
 * of a page lookup and took the whole import with it, before a single component was built. A stale
 * node is not an error: it is a node that is not there, which is exactly what a name nothing
 * matches says.
 */
function nameOf(node) {
  try {
    if (!node || node.removed) return '';
    return node.name;
  } catch (error) {
    return '';
  }
}

/** The page name the studio declares; the plugin's own fallback, kept in step by a test. */
const ICONS_PAGE_DEFAULT = 'Icons Library';

/** Figma has no page groups, so an empty page named like a heading is what divides the list. */
const SEPARATOR_MARK = '\u2014';

function categorySeparator(category) {
  return SEPARATOR_MARK + SEPARATOR_MARK + ' ' + category + ' ' + SEPARATOR_MARK + SEPARATOR_MARK;
}

/**
 * Puts the pages in the order the spec asks for.
 *
 * Appending a page that already exists moves it to the end, so walking the list in order leaves
 * exactly that order behind — and anything the file already had, Cover above all, stays in front
 * because it is never appended. The icon library goes last: it is a reference shelf, not a step
 * in the reading order.
 */
async function orderPages(names) {
  for (const name of names) {
    const page = figma.root.children.find((candidate) => nameOf(candidate) === name);
    if (page) figma.root.appendChild(page);
  }
  const icons = figma.root.children.find((candidate) => nameOf(candidate) === ICONS_PAGE_DEFAULT);
  if (icons) figma.root.appendChild(icons);
}

/**
 * Everything a node can be an instance of, by the key the spec addresses it with.
 *
 * An icon is a component of its own, so it is keyed by its name. A variant of a set is keyed by
 * its set and its variant name, because `Type=Primary, Size=Middle` means nothing without knowing
 * which component it is a variant of.
 *
 * Read from the file rather than from this run: the ordinary case is a component import into a
 * file whose icons were built weeks ago, and a Modal that wants a Button should find the Button
 * that is already there.
 */
function indexComponent(index, component) {
  const own = nameOf(component);
  if (own === '') return;
  const parent = component.parent;
  const key = parent && parent.type === 'COMPONENT_SET' ? nameOf(parent) + '/' + own : own;
  index.set(key, component);
  index.namespaces.add(key.split('/')[0]);
}

/**
 * Whether a missing key is worth complaining about.
 *
 * `Phosphor/24/plus` missing when the file has no Phosphor at all means the icons were never
 * imported — a supported choice, and silence is the right answer. The same key missing when the
 * file is full of Phosphor icons means the spec named one that is not there, which is a fault.
 */
function shouldWarnAboutMissing(index, key) {
  return Boolean(index) && index.namespaces.has(String(key).split('/')[0]);
}

async function indexInstantiable(pageNames) {
  const index = new Map();
  index.namespaces = new Set();
  for (const name of pageNames) {
    const page = figma.root.children.find((candidate) => nameOf(candidate) === name);
    if (!page) continue;
    await page.loadAsync();
    const components = page.findAllWithCriteria
      ? page.findAllWithCriteria({ types: ['COMPONENT'] })
      : page.findAll((node) => node.type === 'COMPONENT');
    for (const component of components) indexComponent(index, component);
  }
  return index;
}

async function findOrCreatePage(name) {
  for (const page of figma.root.children) {
    if (nameOf(page) === name) {
      await page.loadAsync();
      return page;
    }
  }
  const page = figma.createPage();
  page.name = name;
  return page;
}

/**
 * Component sets, built after the variables and styles they bind to.
 *
 * Regenerating replaces a set, and replacing a component set in Figma detaches its instances — so
 * an existing set is left alone unless the run explicitly asks to replace it.
 */
/** Wide enough that the widest variant (a 480px Alert) still wraps two to a row. */
const SET_WIDTH = 1400;

async function importComponents(file, resolveVariable, warn, post, replaceExisting, icons) {
  const styles = await indexStyles();
  let created = 0;
  let skipped = 0;

  const wantsInstances = JSON.stringify(file.sets || []).indexOf('"instanceOf":"') !== -1;
  if (wantsInstances && (!icons || icons.size === 0)) {
    post('Nothing instantiable in this file yet, so those slots stay as placeholders.');
  }

  const pageNames = [];
  for (const category of file.categories || []) {
    const inCategory = (file.sets || []).filter((set) => set.category === category);
    // A separator with nothing under it is a heading for an empty section.
    if (inCategory.length === 0) continue;
    pageNames.push(categorySeparator(category));
    for (const set of inCategory) pageNames.push(set.name);
  }
  // Anything the spec forgot to categorise still gets a page rather than being dropped.
  for (const set of file.sets || []) {
    if (pageNames.indexOf(set.name) === -1) {
      warn('"' + set.name + '" names no category, so its page sits outside the groups.');
      pageNames.push(set.name);
    }
  }

  for (const set of file.sets || []) {
    const page = await findOrCreatePage(set.name);
    const existingSets = page.findChildren
      ? page.findChildren((child) => child.type === 'COMPONENT_SET')
      : [];
    let cursorY = 0;
    const already = existingSets.find((candidate) => nameOf(candidate) === set.name);
    if (already && !replaceExisting) {
      warn('"' + set.name + '" is already on the ' + page.name + ' page and was left alone. Tick "replace existing components" to regenerate it.');
      skipped += 1;
      cursorY = Math.max(cursorY, already.y + already.height + 120);
      continue;
    }

    post('Building ' + set.name + ' — ' + set.variants.length + ' variants');
    const propertyNodes = [];
    const components = [];

    for (const variant of set.variants) {
      const component = figma.createComponent();
      component.name = variantName(variant.variant, set.axes);
      const root = await renderNode(variant.node, resolveVariable, warn, propertyNodes, icons, styles);

      // The component itself is the frame: copy the rendered root onto it, then drop the stand-in.
      const rootIsText = root.type === 'TEXT';
      const rootIsInstance = root.type === 'INSTANCE';
      if (rootIsText || rootIsInstance || (root.layoutMode && root.layoutMode !== 'NONE')) {
        component.layoutMode = rootIsText || rootIsInstance ? 'HORIZONTAL' : root.layoutMode;
        component.primaryAxisAlignItems = rootIsText || rootIsInstance ? 'CENTER' : root.primaryAxisAlignItems;
        component.counterAxisAlignItems = rootIsText || rootIsInstance ? 'CENTER' : root.counterAxisAlignItems;
      }
      component.clipsContent = false;
      if (rootIsText || rootIsInstance) {
        component.appendChild(root);
        component.fills = [];
        component.strokes = [];
      } else {
        while (root.children.length > 0) component.appendChild(root.children[0]);
        // A style is carried across as a style. Copying the paints it produced would leave the
        // component the right colour and no longer attached to the thing that decides it.
        if (root.fillStyleId) await component.setFillStyleIdAsync(root.fillStyleId);
        else component.fills = root.fills;
        if (root.strokeStyleId) await component.setStrokeStyleIdAsync(root.strokeStyleId);
        else component.strokes = root.strokes;
        if (root.effectStyleId) await component.setEffectStyleIdAsync(root.effectStyleId);
        if (root.dashPattern && root.dashPattern.length > 0) component.dashPattern = root.dashPattern;
        component.strokeWeight = root.strokeWeight;
      }

      // Re-apply what lived on the stand-in frame, resize before sizing for the same reason.
      applySizing(component, variant.node, warn);

      if (!rootIsText) {
        for (const field of Object.keys(variant.node.bind || {})) {
          const variableName = variant.node.bind[field];
          if (!variableName) continue;
          const variable = resolveVariable(variableName);
          if (!variable) continue;
          if (field === 'cornerRadius') {
            for (const corner of CORNER_FIELDS) bindField(component, corner, variable, component.name, warn);
          } else {
            bindField(component, field, variable, component.name, warn);
          }
        }
      }
      if (!rootIsText && !rootIsInstance) root.remove();
      components.push(component);
    }

    for (const component of components) page.appendChild(component);
    const componentSet = figma.combineAsVariants(components, page);
    componentSet.name = set.name;
    if (set.description) componentSet.description = set.description;

    // Combining leaves every variant stacked at 0,0 — Figma lays a set out only if something
    // tells it to, and a 60-variant Button with nothing said is 60 buttons on one spot. A
    // wrapping auto-layout is what spreads them into the grid the set is meant to read as.
    componentSet.layoutMode = 'HORIZONTAL';
    componentSet.layoutWrap = 'WRAP';
    componentSet.primaryAxisSizingMode = 'FIXED';
    componentSet.counterAxisSizingMode = 'AUTO';
    componentSet.itemSpacing = 24;
    componentSet.counterAxisSpacing = 24;
    componentSet.paddingLeft = 32;
    componentSet.paddingRight = 32;
    componentSet.paddingTop = 32;
    componentSet.paddingBottom = 32;
    componentSet.resize(SET_WIDTH, componentSet.height);

    componentSet.x = 0;
    componentSet.y = cursorY;
    cursorY += componentSet.height + 120;

    // A set built now is something the next set can hold an instance of — a Modal wants the
    // Button this loop just made, and it is two iterations away.
    for (const variant of componentSet.children) indexComponent(icons, variant);

    for (const property of set.properties || []) {
      // A swap property's default is a component *key*, which only this side knows: the studio
      // names the component, and the lookup happens where the components actually exist.
      let defaultValue = property.defaultValue;
      // A swap property's default is a component, and Figma will take it by key or by id. Which
      // one it takes is not a matter of taste: `key` is empty until the file has been published,
      // so in an unpublished file the key is the empty string and every swap property is rejected
      // as "incompatible with component property type". The id always exists, so it is the
      // fallback rather than the first choice — a key survives the component being rebuilt.
      let candidates = null;
      if (property.type === 'INSTANCE_SWAP') {
        const main = icons ? icons.get(property.defaultValue) : null;
        if (!main) {
          if (shouldWarnAboutMissing(icons, property.defaultValue)) {
            warn('"' + property.defaultValue + '" is not in this file, so ' + set.name + ' has no ' + property.name + ' property.');
          }
          continue;
        }
        candidates = [main.key, main.id].filter((value) => typeof value === 'string' && value !== '');
      }

      let propertyId;
      const attempts = candidates || [defaultValue];
      let lastError = null;
      for (const value of attempts) {
        try {
          propertyId = componentSet.addComponentProperty(property.name, property.type, value);
          lastError = null;
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (lastError || propertyId === undefined) {
        warn(
          'Could not add the "' + property.name + '" property to ' + set.name + ': ' +
          (lastError && lastError.message ? lastError.message : String(lastError))
        );
        continue;
      }
      const field = property.type === 'TEXT' ? 'characters' : property.type === 'INSTANCE_SWAP' ? 'mainComponent' : 'visible';
      for (const entry of propertyNodes) {
        if (entry.property.name !== property.name) continue;
        try {
          entry.node.componentPropertyReferences = { [field]: propertyId };
        } catch (error) {
          warn('Could not attach "' + property.name + '" to a ' + set.name + ' layer: ' + (error && error.message ? error.message : String(error)));
        }
      }
    }

    if (already) already.remove();
    created += 1;
  }

  // The separators are pages with nothing on them, so they are created only once every set that
  // needs a page has one — a heading above an empty section is worse than no heading.
  for (const name of pageNames) {
    if (name.charAt(0) === SEPARATOR_MARK) await findOrCreatePage(name);
  }
  await orderPages(pageNames);

  return { created: created, skipped: skipped, pages: pageNames.length };
}

/**
 * The Icons Library page: one component per icon, at each of the system's icon sizes.
 *
 * The icons are drawn as vectors from the sets' own artwork, not as type. Rendering them as glyphs
 * meant the font had to be installed locally first, and a setup step between a designer and their
 * icons is a step that does not happen — what happened instead was an empty page and a warning.
 *
 * This runs from `icons.json` alone as readily as from a full bundle, because choosing an icon set
 * is normally something that happens after the system is already in Figma. It creates no variables
 * and needs no manifest.
 */

/** The two sizes the system draws icons at, and the Semantic roles that carry them. */
const ICON_SIZES = [
  { label: '16', px: 16, artworkPx: 14, variable: 'size/icon/sm' },
  { label: '24', px: 24, artworkPx: 20, variable: 'size/icon/lg' }
];

/** Wide enough for a row of 24px icons to read as a grid rather than a column. */
const ICON_GRID_WIDTH = 1040;

/**
 * How many icons to draw before handing the main thread back.
 *
 * Figma runs a plugin on the thread that paints, so a loop of several thousand nodes with no break
 * in it freezes the window outright — not slowly, entirely. Yielding also lets the progress line
 * actually reach the dialog, which is the difference between "working" and "hung".
 */
const ICON_YIELD_EVERY = 100;

function yieldToUi() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function paintIconNode(node, set, paint) {
  // Descendants only. The wrapper frame Figma builds around an SVG also answers to `fills`, and
  // painting it would put a solid square behind every filled icon.
  const shapes = node.findAll ? node.findAll((child) => 'fills' in child || 'strokes' in child) : [];
  for (const shape of shapes) {
    if (set.render === 'stroke') {
      if ('strokes' in shape && shape.strokes.length > 0) shape.strokes = [paint];
    } else if ('fills' in shape && Array.isArray(shape.fills) && shape.fills.length > 0) {
      shape.fills = [paint];
    }
  }
}

/**
 * The grid is switched on *after* its icons are in it.
 *
 * Appending into a frame that already has auto-layout makes Figma reflow the whole wrap on every
 * single append — 1,512 icons is over a million layout passes for one frame, and it is the reason
 * the import appeared to hang. Filling the frame flat and turning the layout on once costs one.
 */
function enableIconGrid(frame) {
  frame.layoutMode = 'HORIZONTAL';
  frame.layoutWrap = 'WRAP';
  frame.primaryAxisSizingMode = 'FIXED';
  frame.counterAxisSizingMode = 'AUTO';
  frame.itemSpacing = 16;
  frame.counterAxisSpacing = 16;
  frame.paddingLeft = 32;
  frame.paddingRight = 32;
  frame.paddingTop = 32;
  frame.paddingBottom = 32;
  frame.resize(ICON_GRID_WIDTH, frame.height);
}

async function importIcons(file, resolveVariable, warn, post, replaceExisting, wantedSets) {
  // Only the sets the import dialog ticked. The bundle carries every set it knows so that the
  // choice can be made here, in front of the file, rather than back in the studio.
  const sets = (file.sets || []).filter((set) => !wantedSets || wantedSets.indexOf(set.id) !== -1);
  if (sets.length === 0) return { page: null, created: 0, skipped: 0 };

  // Both bound, not literal: the page is a surface with content on it like any other, and a theme
  // switch has to move the icons and the sheet they sit on together.
  const ink = resolveVariable ? resolveVariable('color/content/primary') : null;
  const inkPaint = ink ? boundPaint(ink, 'icon', warn) : null;
  if (!inkPaint) warn('color/content/primary is not in this file, so the icons keep the colour their artwork shipped with.');

  const surface = resolveVariable ? resolveVariable('color/surface/default') : null;
  const surfacePaint = surface ? boundPaint(surface, 'icon grid', warn) : null;
  if (!surfacePaint) warn('color/surface/default is not in this file, so the icon grids have no background.');

  const page = await findOrCreatePage(file.page || ICONS_PAGE_DEFAULT);
  const existingFrames = page.findChildren ? page.findChildren((child) => child.type === 'FRAME') : [];

  let created = 0;
  let skipped = 0;
  let cursorY = 0;

  for (const set of sets) {
    const total = (set.icons || []).length;
    const targets = [];

    for (const size of ICON_SIZES) {
      const frameName = set.name + ' · ' + size.label + ' — ' + set.family;
      const already = existingFrames.find((candidate) => nameOf(candidate) === frameName);
      if (already && !replaceExisting) {
        warn('"' + frameName + '" is already on the ' + page.name + ' page and was left alone. Tick "replace existing components" to rebuild it.');
        skipped += total;
        cursorY = Math.max(cursorY, already.y + already.height + 120);
        continue;
      }
      if (already) already.remove();

      const frame = figma.createFrame();
      frame.name = frameName;
      frame.fills = surfacePaint ? [surfacePaint] : [];
      page.appendChild(frame);
      targets.push({ size: size, frame: frame, variable: resolveVariable ? resolveVariable(size.variable) : null });
    }
    if (targets.length === 0) continue;

    post('Drawing ' + set.name + ' — ' + total + ' icons at ' + targets.length + ' sizes');

    let drawn = 0;
    for (const icon of set.icons || []) {
      let base;
      try {
        base = figma.createNodeFromSvg(
          '<svg xmlns="http://www.w3.org/2000/svg" ' + set.svgAttributes + '>' + icon.markup + '</svg>'
        );
      } catch (error) {
        warn('Could not draw ' + set.name + '/' + icon.name + ': ' + (error && error.message ? error.message : String(error)));
        skipped += targets.length;
        continue;
      }

      // The root `fill` the wrapper inherits from the source `<svg>` would render as a solid
      // square behind the icon. The colour belongs to the shapes, never to the box around them.
      if ('fills' in base) base.fills = [];
      if (inkPaint) paintIconNode(base, set, inkPaint);

      for (let index = 0; index < targets.length; index += 1) {
        const target = targets[index];
        // Parsed once, copied for the other size. Re-parsing the same markup per size doubled the
        // most expensive call in the pass for artwork that is identical either way.
        const artwork = index === targets.length - 1 ? base : base.clone();

        const component = figma.createComponent();
        // A slash in a component name is what gives the assets panel its folders, so a set lands
        // as one browsable group per size rather than thousands of loose components.
        component.name = set.name + '/' + target.size.label + '/' + icon.name;
        component.fills = [];
        // The component is its own auto-layout box, which is what makes its size bindable without
        // the grid around it having to be live while it is being filled.
        component.layoutMode = 'HORIZONTAL';
        component.primaryAxisAlignItems = 'CENTER';
        component.counterAxisAlignItems = 'CENTER';
        component.clipsContent = false;
        target.frame.appendChild(component);
        component.resize(target.size.px, target.size.px);
        try {
          component.layoutSizingHorizontal = 'FIXED';
          component.layoutSizingVertical = 'FIXED';
        } catch (error) {
          warn('Could not fix the size of ' + component.name + ': ' + (error && error.message ? error.message : String(error)));
        }

        // The size is a token, not a literal: retuning size/icon/sm moves every 16px icon at once.
        if (target.variable) {
          bindField(component, 'width', target.variable, component.name, warn);
          bindField(component, 'height', target.variable, component.name, warn);
        }

        artwork.name = icon.name;
        component.appendChild(artwork);
        // The artwork arrives at its viewBox size — 24 for Lucide, 256 for Phosphor — so it is
        // scaled rather than resized, which would stretch the frame and leave the paths behind.
        // It stays slightly inset inside the token-sized component box, matching how icons sit in
        // Ant-style controls instead of filling the entire slot.
        const artworkSize = target.size.artworkPx;
        if (artwork.width > 0 && Math.abs(artwork.width - artworkSize) > 0.01) {
          artwork.rescale(artworkSize / artwork.width);
        }

        created += 1;
      }

      drawn += 1;
      if (drawn % ICON_YIELD_EVERY === 0) {
        post('Drawing ' + set.name + ' — ' + drawn + ' of ' + total);
        await yieldToUi();
      }
    }

    for (const target of targets) {
      enableIconGrid(target.frame);
      target.frame.x = 0;
      target.frame.y = cursorY;
      cursorY += target.frame.height + 120;
    }
  }

  return { page: page.name, created: created, skipped: skipped };
}

async function importBundle(bundle) {
  const log = [];
  const warnings = [];
  const warn = (message) => {
    if (warnings.indexOf(message) === -1) warnings.push(message);
  };
  const post = (message) => figma.ui.postMessage({ type: 'progress', message: message });

  const manifest = bundle.manifest;
  const stylesFile = (bundle.files || {})[STYLES_FILENAME];
  const componentsFile = (bundle.files || {})[COMPONENTS_FILENAME];
  const iconsFile = (bundle.files || {})[ICONS_FILENAME];
  // Styles alone is a legitimate run: re-importing them binds against variables already in the
  // file, so a styles-only bundle should not be rejected for lacking a manifest. Icons alone is
  // the same shape of run, and the common one — the set is usually chosen after the first import.
  if ((!manifest || !manifest.collections) && !stylesFile && !componentsFile && !iconsFile) {
    throw new Error(
      'The bundle has no manifest.json, no ' + STYLES_FILENAME + ', no ' + COMPONENTS_FILENAME +
      ' and no ' + ICONS_FILENAME + '.'
    );
  }

  // Before any write: a font family variable cannot be set while its font is unloaded.
  const fontPreload = await preloadFonts(bundle, warn, post);

  const existingCollections = await figma.variables.getLocalVariableCollectionsAsync();
  const existingVariables = await figma.variables.getLocalVariablesAsync();

  const byCollectionAndName = new Map();
  const byName = new Map();
  for (const variable of existingVariables) {
    const collection = existingCollections.find((candidate) => candidate.id === variable.variableCollectionId);
    if (!collection) continue;
    byCollectionAndName.set(keyFor(collection.name, variable.name), variable);
    byName.set(variable.name, variable);
  }

  const pendingAliases = [];
  // A variable is visited once per mode, so counting visits would inflate the report. Count
  // distinct variables instead: touched minus created is the number updated in place.
  const created = new Set();
  const touched = new Set();

  // ---- pass 1: collections, modes, variables, literal values ----
  for (const collectionName of Object.keys((manifest && manifest.collections) || {})) {
    const entry = manifest.collections[collectionName];
    const collection = await findOrCreateCollection(collectionName, existingCollections);
    if (existingCollections.indexOf(collection) === -1) existingCollections.push(collection);

    const modeNames = Object.keys(entry.modes || {});
    const modeIdByName = syncModes(collection, modeNames);
    post('Collection "' + collectionName + '" — ' + modeNames.length + ' mode(s)');

    for (const modeName of modeNames) {
      const modeId = modeIdByName[modeName];
      const filenames = entry.modes[modeName] || [];

      for (const filename of filenames) {
        const file = bundle.files[filename];
        if (!file) {
          warn('manifest.json lists "' + filename + '" but that file was not provided.');
          continue;
        }

        for (const item of collectLeaves(file, [], [])) {
          const leaf = item.leaf;
          const resolvedType = DTCG_TO_FIGMA_TYPE[leaf.$type];
          if (!resolvedType) {
            warn('Unsupported $type "' + leaf.$type + '" on ' + item.name + '.');
            continue;
          }

          const key = keyFor(collectionName, item.name);
          let variable = byCollectionAndName.get(key);
          if (!variable) {
            variable = figma.variables.createVariable(item.name, collection, resolvedType);
            byCollectionAndName.set(key, variable);
            byName.set(item.name, variable);
            created.add(key);
          }
          touched.add(key);

          if (typeof leaf.$description === 'string') variable.description = leaf.$description;
          const scopes = leafScopes(leaf, warn);
          if (scopes.length > 0) variable.scopes = scopes;
          const codeSyntax = leafCodeSyntax(leaf);
          if (codeSyntax) variable.setVariableCodeSyntax(codeSyntax.platform, codeSyntax.value);
          variable.hiddenFromPublishing = entry.hiddenFromPublishing === true;

          if (isAlias(leaf.$value)) {
            pendingAliases.push({ variable: variable, modeId: modeId, target: aliasToVariableName(leaf.$value), from: item.name });
            continue;
          }

          if (resolvedType === 'COLOR') {
            const rgba = hexToRgba(leaf.$value);
            if (!rgba) {
              warn('Could not parse colour "' + leaf.$value + '" on ' + item.name + '.');
              continue;
            }
            writeValue(variable, modeId, rgba, item.name, modeName, warn);
          } else if (resolvedType === 'FLOAT') {
            writeValue(variable, modeId, Number(leaf.$value), item.name, modeName, warn);
          } else if (
            resolvedType === 'STRING' &&
            item.name.indexOf(ICON_FONT_VARIABLE_PREFIX) === 0 &&
            typeof leaf.$value === 'string' &&
            fontPreload.unavailableIconFamilies.has(leaf.$value)
          ) {
            continue;
          } else {
            writeValue(variable, modeId, leaf.$value, item.name, modeName, warn);
          }
        }
      }
    }
  }

  // ---- pass 2: aliases, now that every target exists ----
  let aliased = 0;
  for (const pending of pendingAliases) {
    const target = byName.get(pending.target);
    if (!target) {
      warn('Alias on ' + pending.from + ' points at "' + pending.target + '", which does not exist in the bundle.');
      continue;
    }
    if (writeValue(pending.variable, pending.modeId, figma.variables.createVariableAlias(target), pending.from, null, warn)) {
      aliased += 1;
    }
  }

  if (manifest && manifest.collections) {
    log.push('Created ' + created.size + ' variables, updated ' + (touched.size - created.size) + ' in place.');
    log.push('Resolved ' + aliased + ' aliases.');
  }

  const resolveVariable = (collectionName, variableName) =>
    byCollectionAndName.get(keyFor(collectionName, variableName)) || byName.get(variableName);

  // ---- pass 3: styles, bound to the variables the passes above created ----
  if (stylesFile) {
    const styles = await importStyles(stylesFile, resolveVariable, warn, post);
    log.push('Created ' + styles.created + ' styles, updated ' + styles.updated + ' in place.');
    log.push('Bound ' + styles.bound + ' style properties to variables.');
  }

  // ---- pass 4: the Icons Library page, which needs no variables of its own ----
  // Before the components, not after: a component's icon slot is an instance of an icon component,
  // so the icons have to exist by the time the slot is built.
  // Off unless the dialog asked for it: thousands of components is not something to do to a file
  // because a JSON file happened to be in the drop.
  if (iconsFile && bundle.importIcons === true) {
    const icons = await importIcons(
      iconsFile,
      (name) => byName.get(name),
      warn,
      post,
      bundle.replaceComponents === true,
      Array.isArray(bundle.iconSets) ? bundle.iconSets : null
    );
    if (icons.page) {
      log.push(
        'Drew ' + icons.created + ' icon ' + (icons.created === 1 ? 'component' : 'components') +
        ' on the "' + icons.page + '" page' + (icons.skipped > 0 ? ', skipped ' + icons.skipped : '') + '.'
      );
    } else {
      log.push('No icon set was ticked, so the Icons Library page was left alone.');
    }
  } else if (iconsFile) {
    log.push('Icons were in the bundle but not ticked, so no Icons Library page was built.');
  }

  // ---- pass 5: components, which bind the Component-tier variables from pass 1 ----
  if (componentsFile) {
    // Indexed from the page rather than from this run, so a component import finds icons a
    // previous run left behind — which is the usual case once the library is set up.
    const instantiable = await indexInstantiable([
      ICONS_PAGE_DEFAULT,
      ...(componentsFile.sets || []).map((set) => set.name)
    ]);
    const components = await importComponents(
      componentsFile,
      (name) => byName.get(name),
      warn,
      post,
      bundle.replaceComponents === true,
      instantiable
    );
    log.push(
      'Built ' + components.created + ' component ' + (components.created === 1 ? 'set' : 'sets') +
      ' across ' + components.pages + ' pages' +
      (components.skipped > 0 ? ', left ' + components.skipped + ' alone' : '') + '.'
    );
  }

  return { log: log, warnings: warnings };
}

figma.ui.onmessage = async (message) => {
  if (message.type === 'cancel') {
    figma.closePlugin();
    return;
  }
  if (message.type !== 'import') return;

  try {
    const result = await importBundle(message.bundle);
    figma.ui.postMessage({ type: 'done', log: result.log, warnings: result.warnings });
    figma.notify(result.log[0]);
  } catch (error) {
    figma.ui.postMessage({ type: 'error', message: error && error.message ? error.message : String(error) });
  }
};
