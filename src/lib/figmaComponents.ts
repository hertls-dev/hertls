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
  fixed?: { paddingTop?: number; paddingBottom?: number; strokeWeight?: number; cornerRadius?: number };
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
  properties: Array<{
    name: string;
    type: 'TEXT' | 'BOOLEAN';
    defaultValue: string | boolean;
    /**
     * Set when an axis removes the node the property drives, so the property is attached on
     * some rows and absent on others — Alert's description is the only case. Everything else
     * must be attached on every variant, or the set exposes a control that changes nothing.
     */
    optional?: boolean;
  }>;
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

/**
 * `danger` is a boolean prop in Ant Design Vue, not a seventh `type`: a danger button is still
 * primary, default, dashed, text or link, and only its colours change. Folding it into the
 * type axis made `Type=Danger` a value with no counterpart in code, so it is its own axis.
 */
const BUTTON_AXES: Axis[] = [
  { name: 'Type', values: ['Primary', 'Default', 'Dashed', 'Text', 'Link'] },
  { name: 'Danger', values: ['False', 'True'] },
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

function buttonSurface(type: string, danger: boolean, disabled: boolean) {
  const bordered = type === 'Default' || type === 'Dashed';
  const dashed = type === 'Dashed';

  // Disabled outranks both type and danger: a button nobody can press should not still be
  // shouting that it is destructive.
  if (disabled) {
    return {
      fill: type === 'Primary' ? 'button/primary/bg-disabled' : bordered ? 'button/base/bg-disabled' : null,
      label: 'button/base/fg-disabled',
      stroke: bordered ? 'button/base/border-disabled' : null,
      dashed
    };
  }

  if (type === 'Primary') {
    return {
      fill: danger ? 'button/danger/bg' : 'button/primary/bg',
      label: danger ? 'button/danger/fg' : 'button/primary/fg',
      stroke: null,
      dashed
    };
  }

  // Every other type carries the danger colour on its text and border rather than as a fill.
  const labelFor: Record<string, string> = {
    Default: 'button/secondary/fg',
    Dashed: 'button/secondary/fg',
    Text: 'button/text/fg',
    Link: 'button/link/fg'
  };

  return {
    fill: bordered ? 'button/secondary/bg' : null,
    label: danger ? 'button/danger/fg-subtle' : labelFor[type],
    stroke: bordered ? (danger ? 'button/danger/border' : 'button/secondary/border') : null,
    dashed
  };
}

function buttonVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const disabled = combo.Disabled === 'True';
  const size = buttonSizeTokens(combo.Size);
  const surface = buttonSurface(combo.Type, combo.Danger === 'True', disabled);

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
      // The resting border, not the focus ring: binding the focus width here drew every
      // bordered button three pixels thick.
      strokeWeight: surface.stroke ? 'button/base/border-width' : undefined
    },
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

const TAG_AXES: Axis[] = [
  { name: 'Color', values: ['Neutral', 'Success', 'Warning', 'Danger', 'Info', 'Featured'] },
  { name: 'Bordered', values: ['True', 'False'] },
  { name: 'Closable', values: ['False', 'True'] }
];

function tagVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const role = combo.Color.toLowerCase();
  const bordered = combo.Bordered === 'True';
  const children: RenderNode[] = [
    {
      type: 'TEXT',
      name: 'Label',
      characters: 'Tag',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: `tag/${role}/fg` }],
      bind: { fontSize: 'tag/base/font-size' },
      componentProperty: { name: 'Label', type: 'TEXT' }
    }
  ];

  if (combo.Closable === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Close',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      bind: { width: 'tag/base/icon-size', height: 'tag/base/icon-size' },
      fills: [{ variable: `tag/${role}/fg` }],
      fixed: { cornerRadius: 2 }
    });
  }

  return {
    type: 'FRAME',
    name: 'Tag',
    // A tag hugs its label rather than taking a control height: it sits inside running text.
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [{ variable: `tag/${role}/bg` }],
    strokes: bordered ? [{ variable: `tag/${role}/border` }] : [],
    bind: {
      paddingLeft: 'tag/base/padding-x',
      paddingRight: 'tag/base/padding-x',
      paddingTop: 'tag/base/padding-y',
      paddingBottom: 'tag/base/padding-y',
      itemSpacing: 'tag/base/gap',
      cornerRadius: 'tag/base/radius',
      strokeWeight: bordered ? 'tag/base/border-width' : undefined
    },
    children
  };
}

const SWITCH_AXES: Axis[] = [
  { name: 'Checked', values: ['False', 'True'] },
  { name: 'Size', values: ['Default', 'Small'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function switchVariant(combo: Record<string, string>): RenderNode {
  const checked = combo.Checked === 'True';
  const disabled = combo.Disabled === 'True';
  const scale = combo.Size === 'Small' ? 'size-sm' : 'size-md';
  const track = checked
    ? disabled
      ? 'switch/base/bg-on-disabled'
      : 'switch/base/bg-on'
    : disabled
      ? 'switch/base/bg-off-disabled'
      : 'switch/base/bg-off';

  return {
    type: 'FRAME',
    name: 'Switch',
    // The thumb travels by alignment against a bound inset, so its offset stays a token
    // rather than a hardcoded x that would have to be restated at every size.
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: checked ? 'MAX' : 'MIN',
      horizontalSizing: 'FIXED',
      verticalSizing: 'FIXED'
    },
    fills: [{ variable: track }],
    strokes: [],
    bind: {
      width: `switch/${scale}/track`,
      height: `switch/${scale}/height`,
      cornerRadius: 'switch/base/radius',
      paddingLeft: 'switch/base/inset',
      paddingRight: 'switch/base/inset',
      paddingTop: 'switch/base/inset',
      paddingBottom: 'switch/base/inset'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Thumb',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: 'switch/base/thumb' }],
        bind: { width: `switch/${scale}/thumb`, height: `switch/${scale}/thumb`, cornerRadius: 'switch/base/radius' }
      }
    ]
  };
}

const CHECKBOX_AXES: Axis[] = [
  // Indeterminate is folded into the checked axis rather than added as a second boolean: as
  // separate axes the two could contradict each other, and antd never allows that.
  { name: 'Checked', values: ['False', 'True', 'Indeterminate'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function checkboxVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const disabled = combo.Disabled === 'True';
  const checked = combo.Checked === 'True';
  const marked = combo.Checked !== 'False';

  const box: RenderNode = {
    type: 'FRAME',
    name: 'Box',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    fills: [{ variable: disabled ? 'checkbox/base/bg-disabled' : checked ? 'checkbox/base/bg-checked' : 'checkbox/base/bg' }],
    strokes: [
      { variable: disabled ? 'checkbox/base/border-disabled' : checked ? 'checkbox/base/border-checked' : 'checkbox/base/border' }
    ],
    bind: {
      width: 'checkbox/base/size',
      height: 'checkbox/base/size',
      cornerRadius: 'checkbox/base/radius',
      strokeWeight: 'checkbox/base/border-width'
    },
    children: marked
      ? [
          {
            type: 'FRAME',
            name: checked ? 'Tick' : 'Bar',
            // Glyph geometry, deliberately fixed: a tick is drawn, not spaced.
            width: 8,
            height: checked ? 8 : 2,
            fixed: { cornerRadius: 1 },
            fills: [
              {
                variable: disabled
                  ? 'checkbox/base/mark-disabled'
                  : checked
                    ? 'checkbox/base/mark'
                    : 'checkbox/base/bg-checked'
              }
            ]
          }
        ]
      : undefined
  };

  return {
    type: 'FRAME',
    name: 'Checkbox',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    strokes: [],
    bind: { itemSpacing: 'checkbox/base/gap' },
    children: [
      box,
      {
        type: 'TEXT',
        name: 'Label',
        characters: 'Checkbox',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: disabled ? 'checkbox/base/fg-disabled' : 'checkbox/base/fg' }],
        bind: { fontSize: 'checkbox/base/font-size' },
        componentProperty: { name: 'Label', type: 'TEXT' }
      }
    ]
  };
}

const RADIO_AXES: Axis[] = [
  { name: 'Checked', values: ['False', 'True'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function radioVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const disabled = combo.Disabled === 'True';
  const checked = combo.Checked === 'True';

  return {
    type: 'FRAME',
    name: 'Radio',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    strokes: [],
    bind: { itemSpacing: 'radio/base/gap' },
    children: [
      {
        type: 'FRAME',
        name: 'Box',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        // A radio keeps its surface when checked and states it with the border and dot, which
        // is what separates it from a checkbox at a glance.
        fills: [{ variable: disabled ? 'radio/base/bg-disabled' : 'radio/base/bg' }],
        strokes: [
          { variable: disabled ? 'radio/base/border-disabled' : checked ? 'radio/base/border-checked' : 'radio/base/border' }
        ],
        bind: {
          width: 'radio/base/size',
          height: 'radio/base/size',
          cornerRadius: 'radio/base/radius',
          strokeWeight: 'radio/base/border-width'
        },
        children: checked
          ? [
              {
                type: 'FRAME',
                name: 'Dot',
                width: 8,
                height: 8,
                fixed: { cornerRadius: 9999 },
                fills: [{ variable: disabled ? 'radio/base/dot-disabled' : 'radio/base/dot' }]
              }
            ]
          : undefined
      },
      {
        type: 'TEXT',
        name: 'Label',
        characters: 'Radio',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: disabled ? 'radio/base/fg-disabled' : 'radio/base/fg' }],
        bind: { fontSize: 'radio/base/font-size' },
        componentProperty: { name: 'Label', type: 'TEXT' }
      }
    ]
  };
}

const ALERT_AXES: Axis[] = [
  { name: 'Type', values: ['Success', 'Info', 'Warning', 'Error'] },
  { name: 'Description', values: ['False', 'True'] },
  { name: 'Closable', values: ['False', 'True'] }
];

function alertVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const role = combo.Type.toLowerCase();
  const withDescription = combo.Description === 'True';

  const content: RenderNode[] = [
    {
      type: 'TEXT',
      name: 'Message',
      characters: 'Alert message',
      fontFamily,
      // A message carrying a description below it is a heading for that description.
      fontStyle: withDescription ? 'Medium' : 'Regular',
      fills: [{ variable: `alert/${role}/fg` }],
      bind: { fontSize: 'alert/base/font-size-title' },
      componentProperty: { name: 'Message', type: 'TEXT' }
    }
  ];

  if (withDescription) {
    content.push({
      type: 'TEXT',
      name: 'Description',
      characters: 'Further detail about this alert, on its own line.',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: `alert/${role}/fg` }],
      bind: { fontSize: 'alert/base/font-size-desc' },
      componentProperty: { name: 'Description text', type: 'TEXT' }
    });
  }

  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Icon',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      bind: { width: 'alert/base/icon-size', height: 'alert/base/icon-size' },
      fills: [{ variable: `alert/${role}/fg` }],
      fixed: { cornerRadius: 9999 }
    },
    {
      type: 'FRAME',
      name: 'Content',
      layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [],
      bind: { itemSpacing: 'alert/base/gap' },
      children: content
    }
  ];

  if (combo.Closable === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Close',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      bind: { width: 'alert/base/icon-size', height: 'alert/base/icon-size' },
      fills: [{ variable: `alert/${role}/fg` }],
      fixed: { cornerRadius: 2 }
    });
  }

  return {
    type: 'FRAME',
    name: 'Alert',
    layout: { direction: 'HORIZONTAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 480,
    fills: [{ variable: `alert/${role}/bg` }],
    strokes: [{ variable: `alert/${role}/border` }],
    bind: {
      paddingLeft: 'alert/base/padding-x',
      paddingRight: 'alert/base/padding-x',
      paddingTop: 'alert/base/padding-y',
      paddingBottom: 'alert/base/padding-y',
      itemSpacing: 'alert/base/gap',
      cornerRadius: 'alert/base/radius',
      strokeWeight: 'alert/base/border-width'
    },
    children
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
      },
      {
        name: 'Tag',
        description:
          'Ant Design Vue Tag. The colour presets, bordered and closable are props, so they are variant axes; the label is per-instance, so it is a component property.',
        axes: TAG_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Tag' }],
        variants: expand(TAG_AXES).map((variant) => ({ variant, node: tagVariant(variant, fontFamily) }))
      },
      {
        name: 'Switch',
        description:
          'Ant Design Vue Switch. checked, size and disabled are props, so they are variant axes. The switch carries no per-instance content, so it declares no component properties.',
        axes: SWITCH_AXES,
        properties: [],
        variants: expand(SWITCH_AXES).map((variant) => ({ variant, node: switchVariant(variant) }))
      },
      {
        name: 'Checkbox',
        description:
          'Ant Design Vue Checkbox. checked, indeterminate and disabled are props; the three-state Checked axis folds indeterminate in rather than adding a second boolean that could contradict it.',
        axes: CHECKBOX_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Checkbox' }],
        variants: expand(CHECKBOX_AXES).map((variant) => ({ variant, node: checkboxVariant(variant, fontFamily) }))
      },
      {
        name: 'Radio',
        description:
          'Ant Design Vue Radio. checked and disabled are props, so they are variant axes; the label is per-instance, so it is a component property.',
        axes: RADIO_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Radio' }],
        variants: expand(RADIO_AXES).map((variant) => ({ variant, node: radioVariant(variant, fontFamily) }))
      },
      {
        name: 'Alert',
        description:
          'Ant Design Vue Alert. type, description and closable are props, so they are variant axes; the message and description copy are per-instance, so they are component properties. The description property is named apart from the axis that shows it, because Figma would otherwise list two controls called Description.',
        axes: ALERT_AXES,
        properties: [
          { name: 'Message', type: 'TEXT', defaultValue: 'Alert message' },
          {
            name: 'Description text',
            type: 'TEXT',
            defaultValue: 'Further detail about this alert, on its own line.',
            optional: true
          }
        ],
        variants: expand(ALERT_AXES).map((variant) => ({ variant, node: alertVariant(variant, fontFamily) }))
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
