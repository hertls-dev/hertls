import type { TokenLibrary } from '../domain/types';
import type { FigmaExportFile } from './figmaDtcg';
import { deriveFontFamily } from '../features/variables/FontFamilyEditor';

/**
 * Component specs for the Figma library, modelled on Ant Design Vue's component API.
 *
 * The variant matrix is expanded *here* rather than in the plugin: every combination arrives as a
 * fully-resolved node tree, so the plugin is a renderer with no conditional logic of its own and
 * the shape of each variant is something tests can assert on without a Figma sandbox.
 *
 * What is a variant and what is a component property follows the Figma rule the spec gate already
 * states: a variant axis should map to a code prop. `type`, `size`, `disabled` and `status` are
 * antd props, so they are axes. A label string and whether an icon shows are per-instance
 * overrides, so they are component properties — which also keeps the matrix from multiplying by
 * four for things that never needed their own component.
 *
 * Hover and pressed are deliberately absent. They are interaction states, not props, and the
 * project's own review checklist rejects modelling them as main variants; their tokens exist for
 * prototyping and code, not for a variant row.
 */

export const COMPONENTS_EXPORT_FILENAME = 'components.json';

type Axis = { name: string; values: string[] };

export interface RenderFill {
  /** Component-tier variable this paint binds to. A fill with neither key is skipped entirely. */
  variable?: string;
}

export interface RenderNode {
  type: 'FRAME' | 'TEXT';
  name: string;
  layout?: {
    direction: 'HORIZONTAL' | 'VERTICAL';
    align: 'MIN' | 'CENTER' | 'MAX';
    justify: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
    horizontalSizing: 'HUG' | 'FILL' | 'FIXED';
    verticalSizing: 'HUG' | 'FILL' | 'FIXED';
  };
  width?: number;
  height?: number;
  fills?: RenderFill[];
  strokes?: RenderFill[];
  dashPattern?: number[];
  /** Bindable node fields -> Component-tier variable name. */
  bind?: {
    height?: string;
    width?: string;
    paddingLeft?: string;
    paddingRight?: string;
    paddingTop?: string;
    paddingBottom?: string;
    itemSpacing?: string;
    cornerRadius?: string;
    strokeWeight?: string;
    fontSize?: string;
  };
  /** Literals for the few fields no token covers, so the plugin never invents a number. */
  fixed?: { paddingTop?: number; paddingBottom?: number; strokeWeight?: number };
  characters?: string;
  fontFamily?: string;
  fontStyle?: string;
  visible?: boolean;
  /** Attaches this node to a component property on the set. */
  componentProperty?: { name: string; type: 'TEXT' | 'BOOLEAN' };
  children?: RenderNode[];
}

export interface ComponentVariant {
  /** Axis name -> value, e.g. { Type: 'Primary', Size: 'Middle', Disabled: 'False' }. */
  variant: Record<string, string>;
  node: RenderNode;
}

export interface ComponentSetSpec {
  name: string;
  description: string;
  axes: Axis[];
  properties: Array<{ name: string; type: 'TEXT' | 'BOOLEAN'; defaultValue: string | boolean }>;
  variants: ComponentVariant[];
}

export interface FigmaComponentsExport {
  format: 'hertls.figma-components/1';
  name: string;
  page: string;
  sets: ComponentSetSpec[];
}

/** Every combination of the axes, in declaration order, so the grid reads the way it is written. */
function expand(axes: Axis[]): Array<Record<string, string>> {
  return axes.reduce<Array<Record<string, string>>>(
    (combos, axis) => combos.flatMap((combo) => axis.values.map((value) => ({ ...combo, [axis.name]: value }))),
    [{}]
  );
}

const BUTTON_AXES: Axis[] = [
  { name: 'Type', values: ['Primary', 'Default', 'Dashed', 'Text', 'Link', 'Danger'] },
  { name: 'Size', values: ['Large', 'Middle', 'Small'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

/** button/base/* is the middle size, so only the outer two carry their own tokens. */
function buttonSizeTokens(size: string) {
  const scale = size === 'Large' ? 'size-lg' : size === 'Small' ? 'size-sm' : 'base';
  return {
    height: `button/${scale}/height`,
    paddingX: `button/${scale}/padding-x`,
    fontSize: `button/${scale}/font-size`,
    iconSize: `button/${scale}/icon-size`
  };
}

function buttonSurface(type: string, disabled: boolean) {
  const fillFor: Record<string, string | null> = {
    Primary: disabled ? 'button/primary/bg-disabled' : 'button/primary/bg',
    Default: 'button/secondary/bg',
    Dashed: 'button/secondary/bg',
    Text: 'button/text/bg',
    Link: null,
    Danger: disabled ? 'button/primary/bg-disabled' : 'button/danger/bg'
  };
  const labelFor: Record<string, string> = {
    Primary: 'button/primary/fg',
    Default: 'button/secondary/fg',
    Dashed: 'button/secondary/fg',
    Text: 'button/text/fg',
    Link: 'button/link/fg',
    Danger: 'button/danger/fg'
  };
  const bordered = type === 'Default' || type === 'Dashed';

  return {
    fill: fillFor[type],
    // A disabled label is the same grey on every type: that is the point of the role.
    label: disabled ? 'button/base/fg-disabled' : labelFor[type],
    stroke: bordered ? (disabled ? 'button/base/border-disabled' : 'button/secondary/border') : null,
    dashed: type === 'Dashed'
  };
}

function buttonVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const disabled = combo.Disabled === 'True';
  const size = buttonSizeTokens(combo.Size);
  const surface = buttonSurface(combo.Type, disabled);

  return {
    type: 'FRAME',
    name: 'Button',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: 'HUG',
      verticalSizing: 'FIXED'
    },
    fills: surface.fill ? [{ variable: surface.fill }] : [],
    strokes: surface.stroke ? [{ variable: surface.stroke }] : [],
    dashPattern: surface.dashed ? [4, 4] : undefined,
    bind: {
      height: size.height,
      paddingLeft: size.paddingX,
      paddingRight: size.paddingX,
      itemSpacing: 'button/base/gap',
      // A link button is a run of text, not a surface: no radius, no border.
      cornerRadius: combo.Type === 'Link' ? undefined : 'button/base/radius',
      strokeWeight: surface.stroke ? 'button/base/border-width-focus' : undefined
    },
    fixed: surface.stroke ? { strokeWeight: 1 } : undefined,
    children: [
      {
        type: 'FRAME',
        name: 'Icon',
        layout: {
          direction: 'HORIZONTAL',
          align: 'CENTER',
          justify: 'CENTER',
          horizontalSizing: 'FIXED',
          verticalSizing: 'FIXED'
        },
        bind: { width: size.iconSize, height: size.iconSize },
        fills: [{ variable: surface.label }],
        visible: false,
        componentProperty: { name: 'Icon', type: 'BOOLEAN' }
      },
      {
        type: 'TEXT',
        name: 'Label',
        characters: 'Button',
        fontFamily,
        fontStyle: combo.Type === 'Primary' || combo.Type === 'Danger' ? 'Medium' : 'Regular',
        fills: [{ variable: surface.label }],
        bind: { fontSize: size.fontSize },
        componentProperty: { name: 'Label', type: 'TEXT' }
      }
    ]
  };
}

const INPUT_AXES: Axis[] = [
  { name: 'Size', values: ['Large', 'Middle', 'Small'] },
  { name: 'Status', values: ['Default', 'Error'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function inputSizeTokens(size: string) {
  const scale = size === 'Large' ? 'size-lg' : size === 'Small' ? 'size-sm' : 'base';
  return {
    height: `input/${scale}/height`,
    paddingX: `input/${scale}/padding-x`,
    fontSize: `input/${scale}/font-size`,
    iconSize: `input/${scale}/icon-size`
  };
}

function inputVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const disabled = combo.Disabled === 'True';
  const size = inputSizeTokens(combo.Size);
  // Error outranks disabled on the border: a disabled field that failed validation still reads as
  // the thing that needs fixing.
  const stroke = combo.Status === 'Error' ? 'input/base/border-error' : disabled ? 'input/base/border' : 'input/base/border';

  return {
    type: 'FRAME',
    name: 'Input',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'MIN',
      horizontalSizing: 'FIXED',
      verticalSizing: 'FIXED'
    },
    width: 280,
    fills: [{ variable: disabled ? 'input/base/bg-disabled' : 'input/base/bg' }],
    strokes: [{ variable: stroke }],
    bind: {
      height: size.height,
      paddingLeft: size.paddingX,
      paddingRight: size.paddingX,
      itemSpacing: 'input/base/gap',
      cornerRadius: 'input/base/radius',
      strokeWeight: 'input/base/border-width'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Prefix',
        layout: {
          direction: 'HORIZONTAL',
          align: 'CENTER',
          justify: 'CENTER',
          horizontalSizing: 'FIXED',
          verticalSizing: 'FIXED'
        },
        bind: { width: size.iconSize, height: size.iconSize },
        fills: [{ variable: 'input/base/fg-placeholder' }],
        visible: false,
        componentProperty: { name: 'Prefix', type: 'BOOLEAN' }
      },
      {
        type: 'TEXT',
        name: 'Value',
        characters: 'Please enter',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: disabled ? 'input/base/fg-disabled' : 'input/base/fg-placeholder' }],
        bind: { fontSize: size.fontSize },
        componentProperty: { name: 'Placeholder', type: 'TEXT' }
      }
    ]
  };
}

const CARD_AXES: Axis[] = [
  { name: 'Size', values: ['Default', 'Small'] },
  { name: 'Bordered', values: ['True', 'False'] }
];

function cardVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const small = combo.Size === 'Small';
  const padding = small ? 'card/size-sm/padding' : 'card/base/padding';
  const gap = small ? 'card/size-sm/gap' : 'card/base/gap';
  const bordered = combo.Bordered === 'True';

  return {
    type: 'FRAME',
    name: 'Card',
    layout: {
      direction: 'VERTICAL',
      align: 'MIN',
      justify: 'MIN',
      horizontalSizing: 'FIXED',
      verticalSizing: 'HUG'
    },
    width: 320,
    fills: [{ variable: 'card/base/bg' }],
    strokes: bordered ? [{ variable: 'card/base/border' }] : [],
    bind: {
      paddingLeft: padding,
      paddingRight: padding,
      paddingTop: padding,
      paddingBottom: padding,
      itemSpacing: gap,
      cornerRadius: 'card/base/radius',
      strokeWeight: bordered ? 'card/base/border-width' : undefined
    },
    children: [
      {
        type: 'TEXT',
        name: 'Title',
        characters: 'Card title',
        fontFamily,
        fontStyle: 'Medium',
        fills: [{ variable: 'card/base/fg-title' }],
        bind: { fontSize: 'card/base/font-size-title' },
        componentProperty: { name: 'Title', type: 'TEXT' }
      },
      {
        type: 'TEXT',
        name: 'Body',
        characters: 'Card content goes here.',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'card/base/fg-body' }],
        bind: { fontSize: 'card/base/font-size-body' },
        componentProperty: { name: 'Body', type: 'TEXT' }
      }
    ]
  };
}

export function buildComponentsExport(library: TokenLibrary): FigmaComponentsExport {
  const fontFamily = deriveFontFamily(library);

  return {
    format: 'hertls.figma-components/1',
    name: library.meta.name,
    page: 'Components',
    sets: [
      {
        name: 'Button',
        description:
          'Ant Design Vue Button. Type, size and disabled are props, so they are variants; the label and whether an icon shows are per-instance, so they are component properties.',
        axes: BUTTON_AXES,
        properties: [
          { name: 'Label', type: 'TEXT', defaultValue: 'Button' },
          { name: 'Icon', type: 'BOOLEAN', defaultValue: false }
        ],
        variants: expand(BUTTON_AXES).map((variant) => ({ variant, node: buttonVariant(variant, fontFamily) }))
      },
      {
        name: 'Input',
        description:
          'Ant Design Vue Input. Status covers the default and error cases the token layer models; warning has no border token yet and is left out rather than faked.',
        axes: INPUT_AXES,
        properties: [
          { name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' },
          { name: 'Prefix', type: 'BOOLEAN', defaultValue: false }
        ],
        variants: expand(INPUT_AXES).map((variant) => ({ variant, node: inputVariant(variant, fontFamily) }))
      },
      {
        name: 'Card',
        description: 'Ant Design Vue Card, with the bordered and size props as variants and the text as properties.',
        axes: CARD_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Card title' },
          { name: 'Body', type: 'TEXT', defaultValue: 'Card content goes here.' }
        ],
        variants: expand(CARD_AXES).map((variant) => ({ variant, node: cardVariant(variant, fontFamily) }))
      }
    ]
  };
}

export function createComponentsExportFile(library: TokenLibrary): FigmaExportFile {
  return {
    filename: COMPONENTS_EXPORT_FILENAME,
    data: buildComponentsExport(library) as unknown as Record<string, unknown>
  };
}

/** Every Component-tier variable the specs reference, for the check that they all exist. */
export function referencedVariables(spec: FigmaComponentsExport): string[] {
  const names = new Set<string>();
  const walk = (node: RenderNode) => {
    for (const fill of [...(node.fills ?? []), ...(node.strokes ?? [])]) {
      if (fill.variable) names.add(fill.variable);
    }
    for (const value of Object.values(node.bind ?? {})) {
      if (typeof value === 'string') names.add(value);
    }
    for (const child of node.children ?? []) walk(child);
  };
  for (const set of spec.sets) for (const variant of set.variants) walk(variant.node);
  return [...names].sort();
}
