export type FigmaVariableResolvedType = 'COLOR' | 'FLOAT' | 'STRING' | 'BOOLEAN';

export type FigmaStyleKind = 'PAINT' | 'TEXT' | 'EFFECT' | 'GRID';

/**
 * Two primitive layers, not one: Theme carries the Light/Dark axis and therefore names the
 * mode switch a designer sees, while Scale holds the values that have no theme at all.
 */
export type VariableCollectionRole = 'THEME' | 'SCALE' | 'SEMANTIC' | 'BRAND' | 'COMPONENT';

export type FigmaVariableScope =
  | 'ALL_SCOPES'
  | 'TEXT_CONTENT'
  | 'CORNER_RADIUS'
  | 'WIDTH_HEIGHT'
  | 'GAP'
  | 'ALL_FILLS'
  | 'FRAME_FILL'
  | 'SHAPE_FILL'
  | 'TEXT_FILL'
  | 'STROKE_COLOR'
  | 'STROKE_FLOAT'
  | 'EFFECT_FLOAT'
  | 'EFFECT_COLOR'
  | 'OPACITY'
  | 'FONT_FAMILY'
  | 'FONT_STYLE'
  | 'FONT_WEIGHT'
  | 'FONT_SIZE'
  | 'LINE_HEIGHT'
  | 'LETTER_SPACING'
  | 'PARAGRAPH_SPACING'
  | 'PARAGRAPH_INDENT';

export type CodeSyntaxPlatform = 'WEB' | 'IOS' | 'ANDROID';

export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface VariableAliasValue {
  type: 'VARIABLE_ALIAS';
  collectionName: string;
  variableName: string;
}

export type VariableModeValue = RgbaColor | number | string | boolean | VariableAliasValue;

export interface VariableMode {
  id: string;
  name: string;
  description?: string;
}

export interface VariableCodeSyntax {
  platform: CodeSyntaxPlatform;
  value: string;
}

export interface DesignVariable {
  id: string;
  name: string;
  resolvedType: FigmaVariableResolvedType;
  description?: string;
  scopes: FigmaVariableScope[];
  codeSyntax?: VariableCodeSyntax[];
  valuesByMode: Record<string, VariableModeValue>;
}

export interface VariableCollection {
  id: string;
  name: string;
  role: VariableCollectionRole;
  description?: string;
  sortOrder: number;
  modes: VariableMode[];
  variables: DesignVariable[];
  hiddenFromPublishing: boolean;
  allowedConsumer?: 'ALIAS_ONLY' | 'DESIGNERS' | 'BRAND_OVERRIDES' | 'COMPONENT_INTERNAL';
}

export interface VariablesModule {
  creationPolicy: {
    sourceOfTruth: 'FIGMA';
    namingPattern: 'category/role/variant';
    themeModeNames: ['Light', 'Dark'];
    semanticModeName: 'Value';
    defaultDensityModes: ['Default', 'Compact', 'Comfortable'];
    enforceAliasForSemanticAndComponent: boolean;
    requireScopes: boolean;
    requireWebCodeSyntaxForColorAndSpacing: boolean;
    primitivesHiddenFromPublishing: boolean;
  };
  collections: VariableCollection[];
}

export interface PaintStyleDefinition {
  id: string;
  kind: 'PAINT';
  name: string;
  description?: string;
  color?: RgbaColor;
}

export interface TextStyleDefinition {
  id: string;
  kind: 'TEXT';
  name: string;
  description?: string;
  fontFamily: string;
  fontStyle: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
}

export interface EffectStyleDefinition {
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
}

export interface GridStyleDefinition {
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
}

export interface StylesModule {
  paint: PaintStyleDefinition[];
  text: TextStyleDefinition[];
  effect: EffectStyleDefinition[];
  grid: GridStyleDefinition[];
}

export type StyleDefinition =
  | PaintStyleDefinition
  | TextStyleDefinition
  | EffectStyleDefinition
  | GridStyleDefinition;

export interface StyleVariableBinding {
  id: string;
  styleKind: FigmaStyleKind;
  styleName: string;
  property: string;
  collectionName: string;
  variableName: string;
  note?: string;
}

export interface TokenLibrary {
  meta: {
    name: string;
    version: string;
    updatedAt: string;
    description?: string;
    variableSpecVersion?: string;
  };
  variables: VariablesModule;
  styles: StylesModule;
  bindings: StyleVariableBinding[];
}
