// Figma Plugin Companion runtime scaffold.
// This file runs inside Figma plugin runtime, not inside the React web app.

interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

type FigmaVariableResolvedType = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';
type FigmaStyleKind = 'PAINT' | 'TEXT' | 'EFFECT' | 'GRID';

interface VariableAliasValue {
  type: 'VARIABLE_ALIAS';
  collectionName: string;
  variableName: string;
}

type VariableModeValue = RgbaColor | number | string | boolean | VariableAliasValue;

interface VariableMode {
  id: string;
  name: string;
}

interface DesignVariable {
  id: string;
  name: string;
  resolvedType: FigmaVariableResolvedType;
  description?: string;
  scopes?: string[];
  codeSyntax?: Array<{ platform: 'WEB' | 'IOS' | 'ANDROID'; value: string }>;
  valuesByMode: Record<string, VariableModeValue>;
}

interface VariableCollectionPayload {
  id: string;
  name: string;
  role?: 'PRIMITIVES' | 'SEMANTIC' | 'SPACING' | 'BRAND' | 'COMPONENT';
  hiddenFromPublishing?: boolean;
  modes: VariableMode[];
  variables: DesignVariable[];
}

interface VariablesModulePayload {
  collections: VariableCollectionPayload[];
}

interface StylesModulePayload {
  paint: Array<{ id: string; kind: 'PAINT'; name: string; description?: string; color?: RgbaColor }>;
  text: Array<{
    id: string;
    kind: 'TEXT';
    name: string;
    description?: string;
    fontFamily: string;
    fontStyle: string;
    fontSize: number;
    lineHeight: number;
    letterSpacing?: number;
  }>;
  effect: Array<{
    id: string;
    kind: 'EFFECT';
    name: string;
    description?: string;
    effect: {
      type: 'DROP_SHADOW' | 'INNER_SHADOW' | 'LAYER_BLUR' | 'BACKGROUND_BLUR';
      color?: RgbaColor;
      offset?: { x: number; y: number };
      radius: number;
      spread?: number;
    };
  }>;
  grid: Array<{
    id: string;
    kind: 'GRID';
    name: string;
    description?: string;
    layoutGrid: {
      pattern: 'COLUMNS' | 'ROWS' | 'GRID';
      count?: number;
      gutterSize?: number;
      sectionSize?: number;
      alignment?: 'MIN' | 'MAX' | 'CENTER' | 'STRETCH';
      offset?: number;
    };
  }>;
}

interface StyleVariableBindingPayload {
  id: string;
  styleKind: FigmaStyleKind;
  styleName: string;
  property: string;
  collectionName: string;
  variableName: string;
}

interface PluginPayloadEnvelope {
  action: 'CREATE_VARIABLES' | 'CREATE_STYLES' | 'BIND_STYLES_TO_VARIABLES' | 'CREATE_ALL';
  variables?: VariablesModulePayload;
  styles?: StylesModulePayload;
  bindings?: StyleVariableBindingPayload[];
}

const variableIndex = new Map<string, Variable>();

function variableKey(collectionName: string, variableName: string): string {
  return `${collectionName}/${variableName}`;
}


function applyCollectionMetadata(collection: VariableCollection, payload: VariableCollectionPayload): void {
  const mutableCollection = collection as VariableCollection & { hiddenFromPublishing?: boolean };
  if (typeof payload.hiddenFromPublishing === 'boolean') {
    mutableCollection.hiddenFromPublishing = payload.hiddenFromPublishing;
  }
}

function applyVariableMetadata(variable: Variable, payload: DesignVariable): void {
  const mutableVariable = variable as Variable & {
    scopes?: string[];
    setVariableCodeSyntax?: (platform: string, codeSyntax: string) => void;
  };

  if (payload.scopes) mutableVariable.scopes = payload.scopes;

  for (const item of payload.codeSyntax ?? []) {
    if (typeof mutableVariable.setVariableCodeSyntax === 'function') {
      mutableVariable.setVariableCodeSyntax(item.platform, item.value);
    }
  }
}

function createSolidPaint(color: RgbaColor): SolidPaint {
  return {
    type: 'SOLID',
    color: { r: color.r, g: color.g, b: color.b },
    opacity: color.a
  };
}

function isAlias(value: VariableModeValue): value is VariableAliasValue {
  return typeof value === 'object' && value !== null && 'type' in value && value.type === 'VARIABLE_ALIAS';
}

function resolveValueForFigma(value: VariableModeValue): VariableValue {
  if (isAlias(value)) {
    const variable = variableIndex.get(variableKey(value.collectionName, value.variableName));
    if (!variable) throw new Error(`Missing alias target: ${value.collectionName}/${value.variableName}`);
    return { type: 'VARIABLE_ALIAS', id: variable.id };
  }
  return value as VariableValue;
}

async function createVariables(variablesPayload: VariablesModulePayload): Promise<void> {
  for (const collectionPayload of variablesPayload.collections) {
    const collection = figma.variables.createVariableCollection(collectionPayload.name);
    applyCollectionMetadata(collection, collectionPayload);
    const modeMap = new Map<string, string>();
    const defaultMode = collection.modes[0];
    const firstPayloadMode = collectionPayload.modes[0];

    if (firstPayloadMode) {
      collection.renameMode(defaultMode.modeId, firstPayloadMode.name);
      modeMap.set(firstPayloadMode.id, defaultMode.modeId);
    }

    for (const mode of collectionPayload.modes.slice(1)) {
      const modeId = collection.addMode(mode.name);
      modeMap.set(mode.id, modeId);
    }

    for (const variablePayload of collectionPayload.variables) {
      const variable = figma.variables.createVariable(
        variablePayload.name,
        collection,
        variablePayload.resolvedType
      );

      if (variablePayload.description) variable.description = variablePayload.description;
      applyVariableMetadata(variable, variablePayload);

      variableIndex.set(variableKey(collectionPayload.name, variablePayload.name), variable);
    }

    for (const variablePayload of collectionPayload.variables) {
      const variable = variableIndex.get(variableKey(collectionPayload.name, variablePayload.name));
      if (!variable) continue;

      for (const [sourceModeId, value] of Object.entries(variablePayload.valuesByMode)) {
        const figmaModeId = modeMap.get(sourceModeId);
        if (figmaModeId) variable.setValueForMode(figmaModeId, resolveValueForFigma(value));
      }
    }
  }
}

async function createStyles(stylesPayload: StylesModulePayload): Promise<void> {
  for (const stylePayload of stylesPayload.paint) {
    const style = figma.createPaintStyle();
    style.name = stylePayload.name;
    if (stylePayload.description) style.description = stylePayload.description;
    style.paints = [createSolidPaint(stylePayload.color ?? { r: 56 / 255, g: 30 / 255, b: 114 / 255, a: 1 })];
  }

  for (const stylePayload of stylesPayload.text) {
    const style = figma.createTextStyle();
    style.name = stylePayload.name;
    if (stylePayload.description) style.description = stylePayload.description;
    const fontName = { family: stylePayload.fontFamily, style: stylePayload.fontStyle };
    await figma.loadFontAsync(fontName);
    style.fontName = fontName;
    style.fontSize = stylePayload.fontSize;
    style.lineHeight = { unit: 'PIXELS', value: stylePayload.lineHeight };
    style.letterSpacing = { unit: 'PIXELS', value: stylePayload.letterSpacing ?? 0 };
  }

  for (const stylePayload of stylesPayload.effect) {
    const style = figma.createEffectStyle();
    style.name = stylePayload.name;
    if (stylePayload.description) style.description = stylePayload.description;
    style.effects = [
      {
        type: stylePayload.effect.type,
        visible: true,
        color: stylePayload.effect.color ?? { r: 0, g: 0, b: 0, a: 0.12 },
        offset: stylePayload.effect.offset ?? { x: 0, y: 8 },
        radius: stylePayload.effect.radius,
        spread: stylePayload.effect.spread ?? 0,
        blendMode: 'NORMAL'
      } as Effect
    ];
  }

  for (const stylePayload of stylesPayload.grid) {
    const style = figma.createGridStyle();
    style.name = stylePayload.name;
    if (stylePayload.description) style.description = stylePayload.description;
    style.layoutGrids = [
      {
        pattern: stylePayload.layoutGrid.pattern,
        visible: true,
        color: { r: 56 / 255, g: 30 / 255, b: 114 / 255, a: 0.1 },
        alignment: stylePayload.layoutGrid.alignment ?? 'CENTER',
        gutterSize: stylePayload.layoutGrid.gutterSize ?? 24,
        count: stylePayload.layoutGrid.count ?? 12,
        sectionSize: stylePayload.layoutGrid.sectionSize ?? 72,
        offset: stylePayload.layoutGrid.offset ?? 0
      } as LayoutGrid
    ];
  }
}

async function indexLocalVariables(): Promise<void> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  for (const collection of collections) {
    for (const variableId of collection.variableIds) {
      const variable = await figma.variables.getVariableByIdAsync(variableId);
      if (variable) variableIndex.set(variableKey(collection.name, variable.name), variable);
    }
  }
}

async function bindPaintStyles(bindings: StyleVariableBindingPayload[]): Promise<void> {
  const paintStyles = await figma.getLocalPaintStylesAsync();

  for (const binding of bindings) {
    if (binding.styleKind !== 'PAINT') continue;
    const style = paintStyles.find((item) => item.name === binding.styleName);
    const variable = variableIndex.get(variableKey(binding.collectionName, binding.variableName));
    if (!style || !variable) continue;

    const firstPaint = style.paints[0];
    if (!firstPaint || firstPaint.type !== 'SOLID') continue;

    style.paints = [figma.variables.setBoundVariableForPaint(firstPaint, 'color', variable)];
  }
}

async function run(payload: PluginPayloadEnvelope): Promise<void> {
  await indexLocalVariables();

  if ((payload.action === 'CREATE_VARIABLES' || payload.action === 'CREATE_ALL') && payload.variables) {
    await createVariables(payload.variables);
  }

  if ((payload.action === 'CREATE_STYLES' || payload.action === 'CREATE_ALL') && payload.styles) {
    await createStyles(payload.styles);
  }

  if ((payload.action === 'BIND_STYLES_TO_VARIABLES' || payload.action === 'CREATE_ALL') && payload.bindings) {
    await indexLocalVariables();
    await bindPaintStyles(payload.bindings);
  }

  figma.notify(`${payload.action} finished. Review the file and publish library changes if needed.`);
}

figma.showUI(
  `<main style="font:12px sans-serif;padding:16px"><h2>Figma Variable Styles Studio</h2><p>Paste a plugin payload from the React app and send it to the plugin runtime.</p></main>`,
  { width: 420, height: 240 }
);

figma.ui.onmessage = async (message: { type: 'RUN_PAYLOAD'; payload?: PluginPayloadEnvelope }) => {
  if (message.type === 'RUN_PAYLOAD' && message.payload) {
    try {
      await run(message.payload);
    } catch (error) {
      figma.notify(error instanceof Error ? error.message : 'Plugin run failed', { error: true });
    }
  }
};
