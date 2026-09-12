/**
 * Hertls Variable Import — main thread.
 *
 * Consumes the bundle the studio's "Download Figma variable JSON" button produces:
 * a manifest.json listing collections -> modes -> filenames, plus one DTCG file per
 * (collection, mode). Creates or updates local variable collections, modes and variables.
 *
 * Two passes, because an alias can point at a variable that has not been created yet:
 *   pass 1 — every collection, mode and variable, with literal values only
 *   pass 2 — alias values, resolved against the full name -> variable map
 *
 * Re-running is an update, not a duplicate: collections match by name, modes by name,
 * variables by name within their collection.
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

const DTCG_TO_FIGMA_TYPE = {
  color: 'COLOR',
  number: 'FLOAT',
  string: 'STRING',
  boolean: 'BOOLEAN'
};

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

async function importBundle(bundle) {
  const log = [];
  const warnings = [];
  const warn = (message) => {
    if (warnings.indexOf(message) === -1) warnings.push(message);
  };
  const post = (message) => figma.ui.postMessage({ type: 'progress', message: message });

  const manifest = bundle.manifest;
  if (!manifest || !manifest.collections) throw new Error('manifest.json is missing or has no "collections" key.');

  const existingCollections = await figma.variables.getLocalVariableCollectionsAsync();
  const existingVariables = await figma.variables.getLocalVariablesAsync();

  /**
   * Every variable in the file, keyed by collection *and* name: two collections may legitimately
   * hold the same variable name. JSON-encoding the pair keeps the key unambiguous whatever
   * characters a collection name contains.
   */
  const keyFor = (collectionName, variableName) => JSON.stringify([collectionName, variableName]);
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
  for (const collectionName of Object.keys(manifest.collections)) {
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
            variable.setValueForMode(modeId, rgba);
          } else if (resolvedType === 'FLOAT') {
            variable.setValueForMode(modeId, Number(leaf.$value));
          } else {
            variable.setValueForMode(modeId, leaf.$value);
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
    pending.variable.setValueForMode(pending.modeId, figma.variables.createVariableAlias(target));
    aliased += 1;
  }

  log.push('Created ' + created.size + ' variables, updated ' + (touched.size - created.size) + ' in place.');
  log.push('Resolved ' + aliased + ' aliases.');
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
