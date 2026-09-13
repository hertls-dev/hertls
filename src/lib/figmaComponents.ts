import type { TokenLibrary } from '../domain/types';
import type { FigmaExportFile } from './figmaDtcg';
import { deriveFontFamily } from '../features/variables/FontFamilyEditor';
import { asAlias } from './derive';
import { deriveIconLibrary, iconComponentName, type IconRole } from '../features/variables/IconLibraryEditor';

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
  /**
   * The right-panel paint style that already says this, when one does.
   *
   * A style is preferred over the variable it wraps: it is the thing a designer sees in the right
   * panel and can change in one place, and it resolves to the same variable anyway. The variable
   * stays on the node as the fallback for every colour no style covers — the component tier is
   * wider than the style sheet, and always will be.
   */
  style?: string;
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
  /**
   * The Component-tier elevation token this node sits at, and the effect style that draws it.
   *
   * Elevation is the one thing Figma has no bindable field for — a node wears a shadow as a style
   * or not at all — so the token names the level and the style is looked up from it.
   */
  elevation?: string;
  effectStyle?: string;
  /**
   * The text style that carries this node's size, leading and family — when one matches its
   * weight. The ramp ships Regular and Bold; a Medium label has no style to wear, so it keeps the
   * bound font size instead of being flattened into a weight it is not.
   */
  textStyle?: string;
  visible?: boolean;
  /** Attaches this node to a component property on the set. */
  componentProperty?: { name: string; type: 'TEXT' | 'BOOLEAN' };
  /**
   * The component this node is an instance of, addressed by the key the plugin indexes by: an icon
   * is its own component (`Phosphor/24/plus`), a variant of a set is its set and its variant name
   * (`Button/Type=Primary, …`). Null when the thing it names is not available — no icon set
   * adopted — and the node stays the placeholder box it was.
   */
  instanceOf?: string | null;
  /** An INSTANCE_SWAP property on the set, so an instance can be pointed at something else. */
  swapProperty?: { name: string };
  children?: RenderNode[];
}

export interface ComponentVariant {
  /** Axis name -> value, e.g. { Type: 'Primary', Size: 'Middle', Disabled: 'False' }. */
  variant: Record<string, string>;
  node: RenderNode;
}

/** Ant Design Vue's own grouping, in its own order. The pages follow it so the file reads the way
 * the documentation does. */
export const COMPONENT_CATEGORIES = [
  'General',
  'Layout',
  'Navigation',
  'Data Entry',
  'Data Display',
  'Feedback',
  'Other'
] as const;

export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number];

export interface ComponentSetSpec {
  name: string;
  description: string;
  /** Which antd group this belongs to, which is the page it lands under. */
  category: ComponentCategory;
  axes: Axis[];
  properties: Array<{
    name: string;
    type: 'TEXT' | 'BOOLEAN' | 'INSTANCE_SWAP';
    /** For INSTANCE_SWAP this is a component name; the plugin resolves it to a key on import. */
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
  /**
   * The category order the pages are arranged in. Declared here rather than known by the plugin,
   * so the grouping is a property of the spec and not of the renderer.
   */
  categories: readonly ComponentCategory[];
  sets: ComponentSetSpec[];
}

/**
 * Resolves a role to the Icons Library component that plays it, or null when no set is adopted.
 * Components name the meaning, never the spelling: the two sets disagree on four of seven names.
 */
type IconResolver = (role: IconRole) => string | null;

/**
 * The key a variant of a set is indexed by, which is the set's name and Figma's own variant name.
 *
 * Spelling that string into a spec by hand would be a second copy of the naming contract, and the
 * one that silently rots when an axis is added.
 */
export function variantRef(setName: string, axes: Axis[], combo: Record<string, string>): string {
  return `${setName}/${axes.map((axis) => `${axis.name}=${combo[axis.name]}`).join(', ')}`;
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

function buttonVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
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
        instanceOf: icon('add'),
        swapProperty: { name: 'Icon' },
        // Renamed from `Icon`, which now names the icon itself rather than whether one shows.
        componentProperty: { name: 'Show icon', type: 'BOOLEAN' }
      },
      {
        type: 'FRAME',
        name: 'Spinner',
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
        instanceOf: icon('spinner'),
        // antd's `loading` is a prop, and by this library's own rule a prop should be an axis. It
        // is a property here because the rule that caps a matrix wins: Button is already at sixty
        // variants, and loading would make it a hundred and twenty for one hidden node.
        componentProperty: { name: 'Loading', type: 'BOOLEAN' }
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

function inputVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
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
        instanceOf: icon('search'),
        swapProperty: { name: 'Prefix' },
        componentProperty: { name: 'Show prefix', type: 'BOOLEAN' }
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
      },
      {
        type: 'FRAME',
        name: 'Suffix',
        layout: {
          direction: 'HORIZONTAL',
          align: 'CENTER',
          justify: 'CENTER',
          horizontalSizing: 'FIXED',
          verticalSizing: 'FIXED'
        },
        bind: { width: size.iconSize, height: size.iconSize },
        fills: [{ variable: 'input/base/fg-suffix' }],
        visible: false,
        // antd's `allowClear` puts a cross here and `suffix` puts anything else, so the slot is
        // one node with a swap rather than two nodes that can never both be true.
        instanceOf: icon('close'),
        swapProperty: { name: 'Suffix' },
        componentProperty: { name: 'Show suffix', type: 'BOOLEAN' }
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
    elevation: 'card/base/elevation',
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
        type: 'FRAME',
        name: 'Head',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'SPACE_BETWEEN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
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
        name: 'Extra',
        characters: 'More',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'card/base/fg-extra' }],
        bind: { fontSize: 'card/base/font-size-extra' },
        visible: false,
        // antd's `extra`: the link a card carries opposite its title.
        componentProperty: { name: 'Show extra', type: 'BOOLEAN' }
      }
        ]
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

function tagVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const role = combo.Color.toLowerCase();
  const bordered = combo.Bordered === 'True';
  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Icon',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      bind: { width: 'tag/base/icon-size', height: 'tag/base/icon-size' },
      fills: [{ variable: `tag/${role}/fg` }],
      visible: false,
      // antd's `icon`, which a status tag almost always carries and a plain one never does.
      instanceOf: icon('success'),
      swapProperty: { name: 'Icon' },
      componentProperty: { name: 'Show icon', type: 'BOOLEAN' }
    },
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
      fixed: { cornerRadius: 2 },
      // Fixed by the axis that shows it, so it needs no swap property of its own.
      instanceOf: icon('close')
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

function switchVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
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
      // The word rides opposite the thumb, which is where antd puts it: at the left of a checked
      // switch, at the right of an unchecked one.
      ...(checked ? [] : [      {
        type: 'TEXT' as const,
        name: 'Label',
        characters: 'Off',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'switch/base/fg' }],
        bind: { fontSize: 'switch/base/font-size', paddingLeft: 'switch/base/padding-x', paddingRight: 'switch/base/padding-x' },
        visible: false,
        componentProperty: { name: 'Label', type: 'BOOLEAN' as const }
      }]),
      {
        type: 'FRAME',
        name: 'Thumb',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: 'switch/base/thumb' }],
        bind: { width: `switch/${scale}/thumb`, height: `switch/${scale}/thumb`, cornerRadius: 'switch/base/radius' },
        children: [
          {
            type: 'FRAME',
            name: 'Spinner',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
            // antd spins the thumb itself while a switch waits on a server.
            fills: [{ variable: checked ? 'switch/base/bg-on' : 'switch/base/bg-off' }],
            bind: { width: `switch/${scale}/thumb`, height: `switch/${scale}/thumb` },
            visible: false,
            instanceOf: icon('spinner'),
            componentProperty: { name: 'Loading', type: 'BOOLEAN' }
          }
        ]
      },
      ...(checked ? [      {
        type: 'TEXT' as const,
        name: 'Label',
        characters: 'On',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'switch/base/fg' }],
        bind: { fontSize: 'switch/base/font-size', paddingLeft: 'switch/base/padding-x', paddingRight: 'switch/base/padding-x' },
        visible: false,
        componentProperty: { name: 'Label', type: 'BOOLEAN' as const }
      }] : [])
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

function alertVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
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
      fixed: { cornerRadius: 9999 },
      // The type axis already says which icon this is, so it is fixed rather than swappable.
      instanceOf: icon(role as IconRole),
      // antd's `showIcon`, which is off by default on a plain alert and on for a banner.
      componentProperty: { name: 'Show icon', type: 'BOOLEAN' }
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

  // antd's `action`: something to do about the alert, which sits before the way to dismiss it.
  children.push({
    type: 'FRAME',
    name: 'Action',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    visible: false,
    instanceOf: variantRef('Button', BUTTON_AXES, {
      Type: 'Text',
      Danger: 'False',
      Size: 'Small',
      Disabled: 'False'
    }),
    swapProperty: { name: 'Action' },
    componentProperty: { name: 'Show action', type: 'BOOLEAN' }
  });

  if (combo.Closable === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Close',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      bind: { width: 'alert/base/icon-size', height: 'alert/base/icon-size' },
      fills: [{ variable: `alert/${role}/fg` }],
      fixed: { cornerRadius: 2 },
      instanceOf: icon('close')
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

const AVATAR_AXES: Axis[] = [
  { name: 'Size', values: ['Large', 'Default', 'Small'] },
  { name: 'Shape', values: ['Circle', 'Square'] }
];

function avatarVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const scale = combo.Size === 'Large' ? 'size-lg' : combo.Size === 'Small' ? 'size-sm' : 'base';
  return {
    type: 'FRAME',
    name: 'Avatar',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: 'FIXED',
      verticalSizing: 'FIXED'
    },
    fills: [{ variable: 'avatar/base/bg' }],
    strokes: [],
    bind: {
      width: `avatar/${scale}/size`,
      height: `avatar/${scale}/size`,
      // A circle is the pill radius, not a number: the square shape is the one with a token of
      // its own, and rounding a 48px circle by hand is how a 40px one ends up an oval.
      cornerRadius: combo.Shape === 'Circle' ? 'avatar/base/radius-circle' : 'avatar/base/radius'
    },
    children: [
      {
        type: 'TEXT',
        name: 'Initial',
        characters: 'A',
        fontFamily,
        fontStyle: 'Medium',
        fills: [{ variable: 'avatar/base/fg' }],
        bind: { fontSize: `avatar/${scale}/font-size` },
        componentProperty: { name: 'Initial', type: 'TEXT' }
      }
    ]
  };
}

const BADGE_AXES: Axis[] = [
  { name: 'Status', values: ['Neutral', 'Success', 'Warning', 'Danger', 'Info'] },
  // antd's `dot` prop: the same badge with the count taken out.
  { name: 'Dot', values: ['False', 'True'] }
];

function badgeVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const role = combo.Status.toLowerCase();
  const dot = combo.Dot === 'True';

  return {
    type: 'FRAME',
    name: 'Badge',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: dot ? 'FIXED' : 'HUG',
      verticalSizing: 'FIXED'
    },
    fills: [{ variable: `badge/${role}/bg` }],
    strokes: [],
    bind: dot
      ? { width: 'badge/base/dot-size', height: 'badge/base/dot-size', cornerRadius: 'badge/base/radius' }
      : {
          height: 'badge/base/height',
          paddingLeft: 'badge/base/padding-x',
          paddingRight: 'badge/base/padding-x',
          cornerRadius: 'badge/base/radius'
        },
    children: dot
      ? undefined
      : [
          {
            type: 'TEXT',
            name: 'Count',
            characters: '8',
            fontFamily,
            fontStyle: 'Medium',
            fills: [{ variable: `badge/${role}/fg` }],
            bind: { fontSize: 'badge/base/font-size' },
            componentProperty: { name: 'Count', type: 'TEXT' }
          }
        ]
  };
}

const DIVIDER_AXES: Axis[] = [
  { name: 'Direction', values: ['Horizontal', 'Vertical'] },
  { name: 'Label', values: ['False', 'True'] },
  // antd's `orientation`, which decides how much rule sits either side of the label.
  { name: 'Orientation', values: ['Center', 'Left', 'Right'] }
];

function dividerVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const vertical = combo.Direction === 'Vertical';
  const labelled = combo.Label === 'True';
  const orientation = combo.Orientation;

  // A vertical divider is a rule and nothing else: antd has no vertical divider with a label in it.
  const rule = (name: string): RenderNode => ({
    type: 'FRAME',
    name,
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: vertical ? 'FIXED' : 'FILL',
      verticalSizing: vertical ? 'FILL' : 'FIXED'
    },
    fills: [{ variable: 'divider/base/color' }],
    bind: vertical ? { width: 'divider/base/thickness' } : { height: 'divider/base/thickness' }
  });

  if (vertical) {
    return {
      type: 'FRAME',
      name: 'Divider',
      layout: {
        direction: 'VERTICAL',
        align: 'CENTER',
        justify: 'CENTER',
        horizontalSizing: 'FIXED',
        verticalSizing: 'FIXED'
      },
      width: 1,
      height: 24,
      fills: [],
      children: [rule('Rule')]
    };
  }

  return {
    type: 'FRAME',
    name: 'Divider',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: 'FIXED',
      verticalSizing: 'HUG'
    },
    width: 480,
    fills: [],
    bind: { itemSpacing: 'divider/base/gap' },
    children: labelled
      ? [
          // A left-oriented label keeps a short stub of rule before it and the rest after, which
          // is the difference between "Section" as a heading and as a divider caption.
          { ...rule('Rule left'), layout: { ...rule('Rule left').layout!, horizontalSizing: orientation === 'Left' ? 'FIXED' : 'FILL' }, width: orientation === 'Left' ? 24 : undefined },
          {
            type: 'TEXT',
            name: 'Label',
            characters: 'Section',
            fontFamily,
            fontStyle: 'Regular',
            fills: [{ variable: 'divider/base/fg' }],
            bind: { fontSize: 'divider/base/font-size' },
            componentProperty: { name: 'Label', type: 'TEXT' }
          },
          { ...rule('Rule right'), layout: { ...rule('Rule right').layout!, horizontalSizing: orientation === 'Right' ? 'FIXED' : 'FILL' }, width: orientation === 'Right' ? 24 : undefined }
        ]
      : [rule('Rule')]
  };
}

const PROGRESS_AXES: Axis[] = [
  { name: 'Status', values: ['Normal', 'Success', 'Exception'] },
  { name: 'Info', values: ['True', 'False'] }
];

function progressVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const role = combo.Status.toLowerCase();
  const filled = combo.Status === 'Success' ? 1 : combo.Status === 'Exception' ? 0.7 : 0.4;

  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Track',
      layout: {
        direction: 'HORIZONTAL',
        align: 'CENTER',
        justify: 'MIN',
        horizontalSizing: 'FILL',
        verticalSizing: 'FIXED'
      },
      fills: [{ variable: 'progress/base/track' }],
      bind: { height: 'progress/base/height', cornerRadius: 'progress/base/radius' },
      children: [
        {
          type: 'FRAME',
          name: 'Fill',
          layout: {
            direction: 'HORIZONTAL',
            align: 'CENTER',
            justify: 'MIN',
            horizontalSizing: 'FIXED',
            verticalSizing: 'FILL'
          },
          // How far along the bar is: a width, which is the one thing here no token describes.
          width: Math.round(360 * filled),
          fills: [{ variable: `progress/${role}/bg` }],
          bind: { cornerRadius: 'progress/base/radius' }
        }
      ]
    }
  ];

  if (combo.Info === 'True') {
    children.push({
      type: 'TEXT',
      name: 'Info',
      characters: combo.Status === 'Success' ? '100%' : combo.Status === 'Exception' ? '70%' : '40%',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: `progress/${role}/fg` }],
      bind: { fontSize: 'progress/base/font-size' },
      componentProperty: { name: 'Info', type: 'TEXT', }
    });
  }

  return {
    type: 'FRAME',
    name: 'Progress',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'MIN',
      horizontalSizing: 'FIXED',
      verticalSizing: 'HUG'
    },
    width: 420,
    fills: [],
    bind: { itemSpacing: 'progress/base/gap' },
    children
  };
}

const INPUT_NUMBER_AXES: Axis[] = [
  { name: 'Size', values: ['Large', 'Middle', 'Small'] },
  { name: 'Status', values: ['Default', 'Error'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function inputNumberVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const disabled = combo.Disabled === 'True';
  const field = inputVariant(combo, fontFamily, icon);

  const arrow = (name: string, role: IconRole): RenderNode => ({
    type: 'FRAME',
    name,
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FILL', verticalSizing: 'FILL' },
    fills: [{ variable: disabled ? 'input-number/stepper/fg-disabled' : 'input-number/stepper/fg' }],
    bind: { width: 'input-number/stepper/icon-size', height: 'input-number/stepper/icon-size' },
    instanceOf: icon(role)
  });

  return {
    ...field,
    name: 'Input number',
    // The field is an Input with a stepper welded to its right edge, so it inherits every input
    // token rather than restating them under a second name.
    children: [
      // A field with a trailing glyph of its own has no room for antd's suffix slot, so both
      // affixes are dropped and the glyph takes the end.
      ...(field.children ?? []).filter((child) => child.name !== 'Prefix' && child.name !== 'Suffix'),
      {
        type: 'FRAME',
        name: 'Stepper',
        layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FILL' },
        fills: [{ variable: 'input-number/stepper/bg' }],
        strokes: [{ variable: 'input-number/stepper/border' }],
        bind: { width: 'input-number/stepper/width', strokeWeight: 'input/base/border-width' },
        children: [arrow('Increment', 'chevron-up'), arrow('Decrement', 'chevron-down')]
      }
    ]
  };
}

const TABS_AXES: Axis[] = [
  // antd's `type`. A line tab hangs under a rule; a card tab sits in a box that reads as part of
  // the panel below it once selected. Different enough that one cannot stand in for the other.
  { name: 'Type', values: ['Line', 'Card'] },
  { name: 'Selected', values: ['False', 'True'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function tabsVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const selected = combo.Selected === 'True';
  const disabled = combo.Disabled === 'True';
  const card = combo.Type === 'Card';

  if (card) {
    return {
      type: 'FRAME',
      name: 'Tab',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
      fills: [{ variable: selected ? 'tabs/card/bg-selected' : 'tabs/card/bg' }],
      strokes: [{ variable: 'tabs/card/border' }],
      bind: {
        paddingLeft: 'tabs/base/padding-x',
        paddingRight: 'tabs/base/padding-x',
        paddingTop: 'tabs/base/padding-y',
        paddingBottom: 'tabs/base/padding-y',
        itemSpacing: 'tabs/base/gap',
        cornerRadius: 'tabs/card/radius',
        strokeWeight: 'tabs/card/border-width'
      },
      children: [
        {
          type: 'TEXT',
          name: 'Label',
          characters: 'Tab',
          fontFamily,
          fontStyle: selected ? 'Medium' : 'Regular',
          fills: [
            { variable: disabled ? 'tabs/base/fg-disabled' : selected ? 'tabs/base/fg-selected' : 'tabs/card/fg' }
          ],
          bind: { fontSize: 'tabs/base/font-size' },
          componentProperty: { name: 'Label', type: 'TEXT' }
        }
      ]
    };
  }

  return {
    type: 'FRAME',
    name: 'Tab',
    layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [{ variable: 'tabs/base/bg' }],
    children: [
      {
        type: 'FRAME',
        name: 'Content',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
        fills: [],
        bind: {
          paddingLeft: 'tabs/base/padding-x',
          paddingRight: 'tabs/base/padding-x',
          paddingTop: 'tabs/base/padding-y',
          paddingBottom: 'tabs/base/padding-y',
          itemSpacing: 'tabs/base/gap'
        },
        children: [
          {
            type: 'TEXT',
            name: 'Label',
            characters: 'Tab',
            fontFamily,
            fontStyle: selected ? 'Medium' : 'Regular',
            fills: [
              { variable: disabled ? 'tabs/base/fg-disabled' : selected ? 'tabs/base/fg-selected' : 'tabs/base/fg' }
            ],
            bind: { fontSize: 'tabs/base/font-size' },
            componentProperty: { name: 'Label', type: 'TEXT' }
          }
        ]
      },
      {
        type: 'FRAME',
        name: 'Indicator',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FILL', verticalSizing: 'FIXED' },
        // Present on every row so the tab keeps its height; only a selected one is painted.
        fills: selected && !disabled ? [{ variable: 'tabs/base/indicator' }] : [],
        bind: { height: 'tabs/base/indicator-height' }
      }
    ]
  };
}

const TOOLTIP_AXES: Axis[] = [{ name: 'Placement', values: ['Top', 'Right', 'Bottom', 'Left'] }];

function tooltipVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const placement = combo.Placement;
  const vertical = placement === 'Top' || placement === 'Bottom';
  // The arrow sits on the side facing whatever the tooltip points at: a tooltip placed above its
  // target has its arrow underneath.
  const arrowFirst = placement === 'Bottom' || placement === 'Right';

  const bubble: RenderNode = {
    type: 'FRAME',
    name: 'Bubble',
    elevation: 'tooltip/base/elevation',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [{ variable: 'tooltip/base/bg' }],
    bind: {
      paddingLeft: 'tooltip/base/padding-x',
      paddingRight: 'tooltip/base/padding-x',
      paddingTop: 'tooltip/base/padding-y',
      paddingBottom: 'tooltip/base/padding-y',
      cornerRadius: 'tooltip/base/radius'
    },
    children: [
      {
        type: 'TEXT',
        name: 'Text',
        characters: 'Tooltip',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'tooltip/base/fg' }],
        bind: { fontSize: 'tooltip/base/font-size' },
        componentProperty: { name: 'Text', type: 'TEXT' }
      }
    ]
  };

  const arrow: RenderNode = {
    type: 'FRAME',
    name: 'Arrow',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    fills: [{ variable: 'tooltip/base/bg' }],
    bind: { width: 'tooltip/base/arrow-size', height: 'tooltip/base/arrow-size' }
  };

  return {
    type: 'FRAME',
    name: 'Tooltip',
    layout: {
      direction: vertical ? 'VERTICAL' : 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: 'HUG',
      verticalSizing: 'HUG'
    },
    fills: [],
    children: arrowFirst ? [arrow, bubble] : [bubble, arrow]
  };
}

const SPIN_AXES: Axis[] = [
  { name: 'Size', values: ['Large', 'Default', 'Small'] },
  { name: 'Tip', values: ['False', 'True'] }
];

function spinVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const scale = combo.Size === 'Large' ? 'size-lg' : combo.Size === 'Small' ? 'size-sm' : 'base';
  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Spinner',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: 'spin/base/fg' }],
      bind: { width: `spin/${scale}/size`, height: `spin/${scale}/size` },
      instanceOf: icon('spinner')
    }
  ];

  if (combo.Tip === 'True') {
    children.push({
      type: 'TEXT',
      name: 'Tip',
      characters: 'Loading',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'spin/base/fg-tip' }],
      bind: { fontSize: 'spin/base/font-size' },
      componentProperty: { name: 'Tip', type: 'TEXT' }
    });
  }

  return {
    type: 'FRAME',
    name: 'Spin',
    layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    bind: { itemSpacing: 'spin/base/gap' },
    children
  };
}

const BREADCRUMB_AXES: Axis[] = [{ name: 'Current', values: ['False', 'True'] }];

function breadcrumbVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const current = combo.Current === 'True';
  const children: RenderNode[] = [
    {
      type: 'TEXT',
      name: 'Label',
      characters: current ? 'Current page' : 'Section',
      fontFamily,
      fontStyle: current ? 'Medium' : 'Regular',
      fills: [{ variable: current ? 'breadcrumb/base/fg-current' : 'breadcrumb/base/fg' }],
      bind: { fontSize: 'breadcrumb/base/font-size' },
      componentProperty: { name: 'Label', type: 'TEXT' }
    }
  ];

  // The last crumb is the page you are on, and nothing follows it — so it carries no separator.
  if (!current) {
    children.push({
      type: 'FRAME',
      name: 'Separator',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: 'breadcrumb/base/separator' }],
      bind: { width: 'breadcrumb/base/icon-size', height: 'breadcrumb/base/icon-size' },
      instanceOf: icon('chevron-right')
    });
  }

  return {
    type: 'FRAME',
    name: 'Crumb',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    bind: { itemSpacing: 'breadcrumb/base/gap' },
    children
  };
}

const STEPS_AXES: Axis[] = [
  { name: 'Status', values: ['Wait', 'Process', 'Finish', 'Error'] },
  // antd's `direction`. A vertical stepper puts its title beside the indicator and runs the
  // connector down past it, which is a different arrangement rather than a rotation.
  { name: 'Direction', values: ['Horizontal', 'Vertical'] },
  // The last step has nothing to connect to, so the connector is a property of position.
  { name: 'Last', values: ['False', 'True'] }
];

function stepsVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const status = combo.Status.toLowerCase();
  const finished = combo.Status === 'Finish';
  const waiting = combo.Status === 'Wait';

  const indicator: RenderNode = {
    type: 'FRAME',
    name: 'Indicator',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    fills: [{ variable: `steps/${status}/bg` }],
    bind: {
      width: 'steps/base/indicator-size',
      height: 'steps/base/indicator-size',
      cornerRadius: 'steps/base/radius'
    },
    children: [
      // A finished step shows a tick and a failed one a cross; the rest show their number.
      finished || combo.Status === 'Error'
        ? {
            type: 'FRAME',
            name: 'Mark',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
            fills: [{ variable: `steps/${status}/fg` }],
            bind: { width: 'steps/base/font-size-indicator', height: 'steps/base/font-size-indicator' },
            instanceOf: icon(finished ? 'success' : 'close')
          }
        : {
            type: 'TEXT',
            name: 'Number',
            characters: '1',
            fontFamily,
            fontStyle: 'Medium',
            fills: [{ variable: `steps/${status}/fg` }],
            bind: { fontSize: 'steps/base/font-size-indicator' }
          }
    ]
  };

  const children: RenderNode[] = [
    indicator,
    {
      type: 'TEXT',
      name: 'Title',
      characters: 'Step',
      fontFamily,
      fontStyle: combo.Status === 'Process' ? 'Medium' : 'Regular',
      fills: [{ variable: waiting ? 'steps/base/title-waiting' : 'steps/base/title' }],
      bind: { fontSize: 'steps/base/font-size' },
      componentProperty: { name: 'Title', type: 'TEXT' }
    }
  ];

  const vertical = combo.Direction === 'Vertical';

  if (combo.Last === 'False') {
    children.push({
      type: 'FRAME',
      name: 'Connector',
      layout: {
        direction: 'HORIZONTAL',
        align: 'CENTER',
        justify: 'CENTER',
        horizontalSizing: vertical ? 'FIXED' : 'FILL',
        verticalSizing: 'FIXED'
      },
      fills: [{ variable: finished ? 'steps/base/connector-done' : 'steps/base/connector' }],
      bind: vertical
        ? { width: 'steps/base/connector-width', height: 'steps/base/connector-length' }
        : { height: 'steps/base/connector-height' }
    });
  }

  // Vertical runs indicator over connector in one column, with the title beside the indicator;
  // horizontal runs indicator, title and connector along one row.
  if (vertical) {
    const [indicatorNode, titleNode, connectorNode] = children;
    return {
      type: 'FRAME',
      name: 'Step',
      layout: { direction: 'HORIZONTAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
      width: 240,
      fills: [],
      bind: { itemSpacing: 'steps/base/gap' },
      children: [
        {
          type: 'FRAME',
          name: 'Rail',
          layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
          fills: [],
          children: connectorNode ? [indicatorNode, connectorNode] : [indicatorNode]
        },
        titleNode
      ]
    };
  }

  return {
    type: 'FRAME',
    name: 'Step',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 240,
    fills: [],
    bind: { itemSpacing: 'steps/base/gap' },
    children
  };
}

const TIMELINE_AXES: Axis[] = [
  { name: 'Colour', values: ['Default', 'Success', 'Danger', 'Neutral'] },
  { name: 'Last', values: ['False', 'True'] }
];

function timelineVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const colour = combo.Colour.toLowerCase();

  const rail: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Dot',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: `timeline/${colour}/dot` }],
      bind: {
        width: 'timeline/base/dot-size',
        height: 'timeline/base/dot-size',
        cornerRadius: 'timeline/base/radius'
      }
    }
  ];

  // The line runs from this entry to the next, so the last entry has none.
  if (combo.Last === 'False') {
    rail.push({
      type: 'FRAME',
      name: 'Line',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FILL' },
      fills: [{ variable: 'timeline/base/line' }],
      bind: { width: 'timeline/base/line-width' }
    });
  }

  return {
    type: 'FRAME',
    name: 'Timeline item',
    layout: { direction: 'HORIZONTAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 320,
    fills: [],
    bind: { itemSpacing: 'timeline/base/gap' },
    children: [
      {
        type: 'FRAME',
        name: 'Rail',
        layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'FILL' },
        fills: [],
        children: rail
      },
      {
        type: 'FRAME',
        name: 'Content',
        layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        children: [
          {
            type: 'TEXT',
            name: 'Text',
            characters: 'Something happened',
            fontFamily,
            fontStyle: 'Regular',
            fills: [{ variable: 'timeline/base/fg' }],
            bind: { fontSize: 'timeline/base/font-size' },
            componentProperty: { name: 'Text', type: 'TEXT' }
          },
          {
            type: 'TEXT',
            name: 'Meta',
            characters: '2026-09-13',
            fontFamily,
            fontStyle: 'Regular',
            fills: [{ variable: 'timeline/base/fg-meta' }],
            bind: { fontSize: 'timeline/base/font-size-meta' },
            componentProperty: { name: 'Meta', type: 'TEXT' }
          }
        ]
      }
    ]
  };
}

const COLLAPSE_AXES: Axis[] = [
  { name: 'Expanded', values: ['False', 'True'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function collapseVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const expanded = combo.Expanded === 'True';
  const disabled = combo.Disabled === 'True';

  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Header',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [{ variable: 'collapse/header/bg' }],
      bind: {
        paddingLeft: 'collapse/base/padding-x',
        paddingRight: 'collapse/base/padding-x',
        paddingTop: 'collapse/base/padding-y',
        paddingBottom: 'collapse/base/padding-y',
        itemSpacing: 'collapse/base/gap'
      },
      children: [
        {
          type: 'FRAME',
          name: 'Chevron',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
          fills: [{ variable: disabled ? 'collapse/header/fg-disabled' : 'collapse/header/fg' }],
          bind: { width: 'collapse/base/icon-size', height: 'collapse/base/icon-size' },
          // Pointing down once the panel is open, the way antd turns it.
          instanceOf: icon(expanded ? 'chevron-down' : 'chevron-right')
        },
        {
          type: 'TEXT',
          name: 'Title',
          characters: 'Panel',
          fontFamily,
          fontStyle: 'Medium',
          fills: [{ variable: disabled ? 'collapse/header/fg-disabled' : 'collapse/header/fg' }],
          bind: { fontSize: 'collapse/base/font-size' },
          componentProperty: { name: 'Title', type: 'TEXT' }
        }
      ]
    }
  ];

  if (expanded) {
    children.push({
      type: 'FRAME',
      name: 'Body',
      layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [{ variable: 'collapse/body/bg' }],
      bind: {
        paddingLeft: 'collapse/base/padding-x',
        paddingRight: 'collapse/base/padding-x',
        paddingTop: 'collapse/base/padding-y',
        paddingBottom: 'collapse/base/padding-y'
      },
      children: [
        {
          type: 'TEXT',
          name: 'Content',
          characters: 'Panel content.',
          fontFamily,
          fontStyle: 'Regular',
          fills: [{ variable: 'collapse/body/fg' }],
          bind: { fontSize: 'collapse/base/font-size' },
          componentProperty: { name: 'Content', type: 'TEXT', }
        }
      ]
    });
  }

  return {
    type: 'FRAME',
    name: 'Collapse',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 480,
    fills: [],
    strokes: [{ variable: 'collapse/base/border' }],
    bind: { cornerRadius: 'collapse/base/radius', strokeWeight: 'collapse/base/border-width' },
    children
  };
}

const SLIDER_AXES: Axis[] = [{ name: 'Disabled', values: ['False', 'True'] }];

function sliderVariant(combo: Record<string, string>): RenderNode {
  const disabled = combo.Disabled === 'True';

  return {
    type: 'FRAME',
    name: 'Slider',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 320,
    fills: [],
    children: [
      {
        type: 'FRAME',
        name: 'Rail',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'FIXED' },
        fills: [{ variable: 'slider/base/rail' }],
        bind: { height: 'slider/base/rail-height', cornerRadius: 'slider/base/radius' },
        children: [
          {
            type: 'FRAME',
            name: 'Track',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MAX', horizontalSizing: 'FIXED', verticalSizing: 'FILL' },
            // Where the handle has been dragged to: a width, which no token describes.
            width: 180,
            fills: [{ variable: disabled ? 'slider/base/track-disabled' : 'slider/base/track' }],
            bind: { cornerRadius: 'slider/base/radius' },
            children: [
              {
                type: 'FRAME',
                name: 'Handle',
                layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
                fills: [{ variable: 'slider/base/handle' }],
                strokes: [
                  { variable: disabled ? 'slider/base/handle-border-disabled' : 'slider/base/handle-border' }
                ],
                bind: {
                  width: 'slider/base/handle-size',
                  height: 'slider/base/handle-size',
                  cornerRadius: 'slider/base/radius',
                  strokeWeight: 'slider/base/handle-border-width'
                }
              }
            ]
          }
        ]
      }
    ]
  };
}

const SEGMENTED_AXES: Axis[] = [
  { name: 'Selected', values: ['False', 'True'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function segmentedVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const selected = combo.Selected === 'True';
  const disabled = combo.Disabled === 'True';

  return {
    type: 'FRAME',
    name: 'Segment',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [{ variable: selected ? 'segmented/selected/bg' : 'segmented/base/bg' }],
    bind: {
      paddingLeft: 'segmented/base/padding-x',
      paddingRight: 'segmented/base/padding-x',
      paddingTop: 'segmented/base/padding-y',
      paddingBottom: 'segmented/base/padding-y',
      cornerRadius: 'segmented/base/radius'
    },
    children: [
      {
        type: 'TEXT',
        name: 'Label',
        characters: 'Segment',
        fontFamily,
        fontStyle: selected ? 'Medium' : 'Regular',
        fills: [
          {
            variable: disabled
              ? 'segmented/base/fg-disabled'
              : selected
                ? 'segmented/selected/fg'
                : 'segmented/base/fg'
          }
        ],
        bind: { fontSize: 'segmented/base/font-size' },
        componentProperty: { name: 'Label', type: 'TEXT' }
      }
    ]
  };
}

const EMPTY_AXES: Axis[] = [{ name: 'Description', values: ['True', 'False'] }];

function emptyVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Illustration',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: 'empty/base/fg' }],
      bind: { width: 'empty/base/icon-size', height: 'empty/base/icon-size' },
      instanceOf: icon('empty')
    }
  ];

  if (combo.Description === 'True') {
    children.push({
      type: 'TEXT',
      name: 'Description',
      characters: 'No data',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'empty/base/fg-description' }],
      bind: { fontSize: 'empty/base/font-size' },
      componentProperty: { name: 'Description', type: 'TEXT' }
    });
  }

  return {
    type: 'FRAME',
    name: 'Empty',
    layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    bind: { itemSpacing: 'empty/base/gap' },
    children
  };
}

const RESULT_AXES: Axis[] = [
  { name: 'Status', values: ['Success', 'Info', 'Warning', 'Error'] },
  { name: 'Subtitle', values: ['True', 'False'] }
];

function resultVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const role = combo.Status.toLowerCase();
  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Icon',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: `result/${role}/fg` }],
      bind: { width: 'result/base/icon-size', height: 'result/base/icon-size' },
      instanceOf: icon(role as IconRole)
    },
    {
      type: 'TEXT',
      name: 'Title',
      characters: 'Something finished',
      fontFamily,
      fontStyle: 'Medium',
      fills: [{ variable: 'result/base/title' }],
      bind: { fontSize: 'result/base/font-size-title' },
      componentProperty: { name: 'Title', type: 'TEXT' }
    }
  ];

  if (combo.Subtitle === 'True') {
    children.push({
      type: 'TEXT',
      name: 'Subtitle',
      characters: 'And here is what happens next.',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'result/base/subtitle' }],
      bind: { fontSize: 'result/base/font-size-subtitle' },
      componentProperty: { name: 'Subtitle', type: 'TEXT' }
    });
  }

  return {
    type: 'FRAME',
    name: 'Result',
    layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 480,
    fills: [],
    bind: { itemSpacing: 'result/base/gap' },
    children
  };
}

const STATISTIC_AXES: Axis[] = [{ name: 'Trend', values: ['None', 'Up', 'Down'] }];

function statisticVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const trend = combo.Trend;
  const valueColour =
    trend === 'Up' ? 'statistic/up/value' : trend === 'Down' ? 'statistic/down/value' : 'statistic/base/value';

  const figure: RenderNode[] = [];
  if (trend !== 'None') {
    figure.push({
      type: 'FRAME',
      name: 'Trend',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: valueColour }],
      bind: { width: 'statistic/base/icon-size', height: 'statistic/base/icon-size' },
      instanceOf: icon(trend === 'Up' ? 'chevron-up' : 'chevron-down')
    });
  }
  figure.push({
    type: 'TEXT',
    name: 'Value',
    characters: '11.28%',
    fontFamily,
    fontStyle: 'Medium',
    fills: [{ variable: valueColour }],
    bind: { fontSize: 'statistic/base/font-size-value' },
    componentProperty: { name: 'Value', type: 'TEXT' }
  });

  return {
    type: 'FRAME',
    name: 'Statistic',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    bind: { itemSpacing: 'statistic/base/gap' },
    children: [
      {
        type: 'TEXT',
        name: 'Title',
        characters: 'Active users',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'statistic/base/title' }],
        bind: { fontSize: 'statistic/base/font-size-title' },
        componentProperty: { name: 'Title', type: 'TEXT' }
      },
      {
        type: 'FRAME',
        name: 'Figure',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'statistic/base/gap' },
        children: figure
      }
    ]
  };
}

const MESSAGE_AXES: Axis[] = [{ name: 'Type', values: ['Success', 'Info', 'Warning', 'Error', 'Loading'] }];

function messageVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const loading = combo.Type === 'Loading';
  const role = loading ? 'info' : combo.Type.toLowerCase();

  return {
    type: 'FRAME',
    name: 'Message',
    elevation: 'message/base/elevation',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [{ variable: 'message/base/bg' }],
    bind: {
      paddingLeft: 'message/base/padding-x',
      paddingRight: 'message/base/padding-x',
      paddingTop: 'message/base/padding-y',
      paddingBottom: 'message/base/padding-y',
      itemSpacing: 'message/base/gap',
      cornerRadius: 'message/base/radius'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Icon',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: `message/${role}/fg` }],
        bind: { width: 'message/base/icon-size', height: 'message/base/icon-size' },
        // Loading borrows the info colour and the spinner: it is news, not a verdict.
        instanceOf: icon(loading ? 'spinner' : (role as IconRole))
      },
      {
        type: 'TEXT',
        name: 'Text',
        characters: 'Saved',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'message/base/fg' }],
        bind: { fontSize: 'message/base/font-size' },
        componentProperty: { name: 'Text', type: 'TEXT' }
      }
    ]
  };
}

const NOTIFICATION_AXES: Axis[] = [
  { name: 'Type', values: ['Success', 'Info', 'Warning', 'Error'] },
  { name: 'Closable', values: ['True', 'False'] }
];

function notificationVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const role = combo.Type.toLowerCase();
  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Icon',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: `message/${role}/fg` }],
      bind: { width: 'notification/base/icon-size', height: 'notification/base/icon-size' },
      instanceOf: icon(role as IconRole)
    },
    {
      type: 'FRAME',
      name: 'Content',
      layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [],
      bind: { itemSpacing: 'notification/base/gap-text' },
      children: [
        {
          type: 'TEXT',
          name: 'Title',
          characters: 'Notification',
          fontFamily,
          fontStyle: 'Medium',
          fills: [{ variable: 'notification/base/fg' }],
          bind: { fontSize: 'notification/base/font-size-title' },
          componentProperty: { name: 'Title', type: 'TEXT' }
        },
        {
          type: 'TEXT',
          name: 'Body',
          characters: 'What happened, in a sentence.',
          fontFamily,
          fontStyle: 'Regular',
          fills: [{ variable: 'notification/base/fg-body' }],
          bind: { fontSize: 'notification/base/font-size-body' },
          componentProperty: { name: 'Body', type: 'TEXT' }
        }
      ]
    }
  ];

  if (combo.Closable === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Close',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: 'notification/base/fg-close' }],
      bind: { width: 'message/base/icon-size', height: 'message/base/icon-size' },
      instanceOf: icon('close')
    });
  }

  return {
    type: 'FRAME',
    name: 'Notification',
    elevation: 'notification/base/elevation',
    layout: { direction: 'HORIZONTAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 384,
    fills: [{ variable: 'notification/base/bg' }],
    bind: {
      paddingLeft: 'notification/base/padding',
      paddingRight: 'notification/base/padding',
      paddingTop: 'notification/base/padding',
      paddingBottom: 'notification/base/padding',
      itemSpacing: 'notification/base/gap',
      cornerRadius: 'notification/base/radius'
    },
    children
  };
}

const SKELETON_AXES: Axis[] = [
  { name: 'Shape', values: ['Text', 'Avatar', 'Button'] },
  { name: 'Round', values: ['False', 'True'] }
];

function skeletonVariant(combo: Record<string, string>): RenderNode {
  const shape = combo.Shape;
  const round = combo.Round === 'True' || shape === 'Avatar';

  // An avatar block is square by side, the others by height: the shape is what decides which
  // dimension the token drives.
  const bind: NonNullable<RenderNode['bind']> = {
    cornerRadius: round ? 'skeleton/base/radius-round' : 'skeleton/base/radius'
  };
  if (shape === 'Avatar') {
    bind.width = 'skeleton/base/avatar-size';
    bind.height = 'skeleton/base/avatar-size';
  } else {
    bind.height = 'skeleton/base/line-height';
  }

  return {
    type: 'FRAME',
    name: 'Skeleton',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: shape === 'Avatar' ? 'FIXED' : 'FIXED',
      verticalSizing: 'FIXED'
    },
    width: shape === 'Text' ? 320 : shape === 'Button' ? 96 : 40,
    fills: [{ variable: 'skeleton/base/bg' }],
    bind
  };
}

const MODAL_AXES: Axis[] = [
  { name: 'Footer', values: ['True', 'False'] },
  { name: 'Danger', values: ['False', 'True'] }
];

/**
 * The middle-size button each modal action is an instance of.
 *
 * Written through `variantRef` and BUTTON_AXES rather than as a string, so adding a Button axis
 * moves these with it instead of leaving a reference that resolves to nothing.
 */
function modalAction(type: string, danger: boolean): string {
  return variantRef('Button', BUTTON_AXES, {
    Type: type,
    Danger: danger ? 'True' : 'False',
    Size: 'Middle',
    Disabled: 'False'
  });
}

function modalVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const danger = combo.Danger === 'True';

  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Header',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'SPACE_BETWEEN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [],
      children: [
        {
          type: 'TEXT',
          name: 'Title',
          characters: 'Are you sure?',
          fontFamily,
          fontStyle: 'Medium',
          fills: [{ variable: 'modal/base/fg' }],
          bind: { fontSize: 'modal/base/font-size-title' },
          componentProperty: { name: 'Title', type: 'TEXT' }
        },
        {
          type: 'FRAME',
          name: 'Close',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
          fills: [{ variable: 'modal/base/fg-close' }],
          bind: { width: 'modal/base/icon-size', height: 'modal/base/icon-size' },
          instanceOf: icon('close')
        }
      ]
    },
    {
      type: 'TEXT',
      name: 'Body',
      characters: 'This cannot be undone.',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'modal/base/fg-body' }],
      bind: { fontSize: 'modal/base/font-size-body' },
      componentProperty: { name: 'Body', type: 'TEXT' }
    }
  ];

  if (combo.Footer === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Footer',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MAX', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [],
      strokes: [{ variable: 'modal/base/border' }],
      bind: { itemSpacing: 'modal/base/gap-actions', strokeWeight: 'modal/base/border-width' },
      children: [
        // Real Button instances, which is the whole point: a modal that restated the button
        // tokens would drift from Button the first time Button changed.
        {
          type: 'FRAME',
          name: 'Cancel',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
          fills: [],
          instanceOf: modalAction('Default', false),
          swapProperty: { name: 'Cancel' }
        },
        {
          type: 'FRAME',
          name: 'Confirm',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
          fills: [],
          instanceOf: modalAction('Primary', danger),
          swapProperty: { name: 'Confirm' }
        }
      ]
    });
  }

  return {
    type: 'FRAME',
    name: 'Modal',
    elevation: 'modal/base/elevation',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 520,
    fills: [{ variable: 'modal/base/bg' }],
    bind: {
      paddingLeft: 'modal/base/padding',
      paddingRight: 'modal/base/padding',
      paddingTop: 'modal/base/padding',
      paddingBottom: 'modal/base/padding',
      itemSpacing: 'modal/base/gap',
      cornerRadius: 'modal/base/radius'
    },
    children
  };
}

const SELECT_AXES: Axis[] = [
  { name: 'Size', values: ['Large', 'Middle', 'Small'] },
  { name: 'Status', values: ['Default', 'Error'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function selectVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const disabled = combo.Disabled === 'True';
  const field = inputVariant(combo, fontFamily, icon);

  return {
    ...field,
    name: 'Select',
    // A select is an Input wearing a chevron, so it inherits every input token rather than
    // restating them. Only the chevron is its own.
    children: [
      // A field with a trailing glyph of its own has no room for antd's suffix slot, so both
      // affixes are dropped and the glyph takes the end.
      ...(field.children ?? []).filter((child) => child.name !== 'Prefix' && child.name !== 'Suffix'),
      {
        type: 'FRAME',
        name: 'Arrow',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: disabled ? 'select/base/fg-arrow-disabled' : 'select/base/fg-arrow' }],
        bind: { width: 'select/base/icon-size', height: 'select/base/icon-size' },
        instanceOf: icon('chevron-down')
      }
    ]
  };
}

const PAGINATION_AXES: Axis[] = [
  { name: 'Type', values: ['Page', 'Prev', 'Next', 'Ellipsis'] },
  { name: 'State', values: ['Default', 'Active', 'Disabled'] }
];

function paginationVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const isPage = combo.Type === 'Page';
  const active = combo.State === 'Active' && isPage;
  const disabled = combo.State === 'Disabled';
  const bordered = combo.Type !== 'Ellipsis';

  const glyph: RenderNode = isPage
    ? {
        type: 'TEXT',
        name: 'Number',
        characters: '1',
        fontFamily,
        fontStyle: active ? 'Medium' : 'Regular',
        fills: [{ variable: disabled ? 'pagination/base/fg-disabled' : active ? 'pagination/active/fg' : 'pagination/base/fg' }],
        bind: { fontSize: 'pagination/base/font-size' },
        componentProperty: { name: 'Number', type: 'TEXT' }
      }
    : {
        type: 'FRAME',
        name: 'Glyph',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: disabled ? 'pagination/base/fg-disabled' : 'pagination/base/fg' }],
        bind: { width: 'pagination/base/icon-size', height: 'pagination/base/icon-size' },
        instanceOf: icon(
          combo.Type === 'Prev' ? 'chevron-left' : combo.Type === 'Next' ? 'chevron-right' : 'ellipsis'
        )
      };

  return {
    type: 'FRAME',
    name: 'Pagination item',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    fills: [{ variable: active ? 'pagination/active/bg' : 'pagination/base/bg' }],
    // An ellipsis is a gap in the run of pages, not a place you can go, so it wears no border.
    strokes: bordered ? [{ variable: 'pagination/base/border' }] : [],
    bind: {
      width: 'pagination/base/size',
      height: 'pagination/base/size',
      cornerRadius: 'pagination/base/radius',
      strokeWeight: bordered ? 'pagination/base/border-width' : undefined
    },
    children: [glyph]
  };
}

const POPCONFIRM_AXES: Axis[] = [{ name: 'Danger', values: ['False', 'True'] }];

function popconfirmVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const danger = combo.Danger === 'True';

  return {
    type: 'FRAME',
    name: 'Popconfirm',
    elevation: 'popconfirm/base/elevation',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 280,
    fills: [{ variable: 'popconfirm/base/bg' }],
    bind: {
      paddingLeft: 'popconfirm/base/padding',
      paddingRight: 'popconfirm/base/padding',
      paddingTop: 'popconfirm/base/padding',
      paddingBottom: 'popconfirm/base/padding',
      itemSpacing: 'popconfirm/base/gap',
      cornerRadius: 'popconfirm/base/radius'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Question',
        layout: { direction: 'HORIZONTAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'popconfirm/base/gap' },
        children: [
          {
            type: 'FRAME',
            name: 'Icon',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
            fills: [{ variable: 'popconfirm/base/fg-icon' }],
            bind: { width: 'popconfirm/base/icon-size', height: 'popconfirm/base/icon-size' },
            instanceOf: icon('warning')
          },
          {
            type: 'TEXT',
            name: 'Text',
            characters: 'Delete this?',
            fontFamily,
            fontStyle: 'Regular',
            fills: [{ variable: 'popconfirm/base/fg' }],
            bind: { fontSize: 'popconfirm/base/font-size' },
            componentProperty: { name: 'Text', type: 'TEXT' }
          }
        ]
      },
      {
        type: 'FRAME',
        name: 'Actions',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MAX', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'popconfirm/base/gap' },
        children: [
          // Small buttons, because a popconfirm is a footnote rather than a dialogue.
          {
            type: 'FRAME',
            name: 'Cancel',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
            fills: [],
            instanceOf: variantRef('Button', BUTTON_AXES, {
              Type: 'Default',
              Danger: 'False',
              Size: 'Small',
              Disabled: 'False'
            }),
            swapProperty: { name: 'Cancel' }
          },
          {
            type: 'FRAME',
            name: 'Confirm',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
            fills: [],
            instanceOf: variantRef('Button', BUTTON_AXES, {
              Type: 'Primary',
              Danger: danger ? 'True' : 'False',
              Size: 'Small',
              Disabled: 'False'
            }),
            swapProperty: { name: 'Confirm' }
          }
        ]
      }
    ]
  };
}

const DRAWER_AXES: Axis[] = [
  { name: 'Placement', values: ['Right', 'Left'] },
  { name: 'Footer', values: ['True', 'False'] }
];

function drawerVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Header',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'SPACE_BETWEEN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [],
      strokes: [{ variable: 'drawer/base/border' }],
      bind: { strokeWeight: 'drawer/base/border-width' },
      children: [
        {
          type: 'TEXT',
          name: 'Title',
          characters: 'Details',
          fontFamily,
          fontStyle: 'Medium',
          fills: [{ variable: 'drawer/base/fg' }],
          bind: { fontSize: 'drawer/base/font-size-title' },
          componentProperty: { name: 'Title', type: 'TEXT' }
        },
        {
          type: 'FRAME',
          name: 'Close',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
          fills: [{ variable: 'drawer/base/fg-close' }],
          bind: { width: 'drawer/base/icon-size', height: 'drawer/base/icon-size' },
          instanceOf: icon('close')
        }
      ]
    },
    {
      type: 'TEXT',
      name: 'Body',
      characters: 'Whatever the drawer is showing.',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'drawer/base/fg-body' }],
      bind: { fontSize: 'drawer/base/font-size-body' },
      componentProperty: { name: 'Body', type: 'TEXT' }
    }
  ];

  if (combo.Footer === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Footer',
      layout: {
        direction: 'HORIZONTAL',
        align: 'CENTER',
        // A right-hand drawer puts its actions on the right; a left-hand one mirrors.
        justify: combo.Placement === 'Left' ? 'MIN' : 'MAX',
        horizontalSizing: 'FILL',
        verticalSizing: 'HUG'
      },
      fills: [],
      strokes: [{ variable: 'drawer/base/border' }],
      bind: { itemSpacing: 'drawer/base/gap', strokeWeight: 'drawer/base/border-width' },
      children: [
        {
          type: 'FRAME',
          name: 'Cancel',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
          fills: [],
          instanceOf: variantRef('Button', BUTTON_AXES, {
            Type: 'Default',
            Danger: 'False',
            Size: 'Middle',
            Disabled: 'False'
          }),
          swapProperty: { name: 'Cancel' }
        },
        {
          type: 'FRAME',
          name: 'Submit',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
          fills: [],
          instanceOf: variantRef('Button', BUTTON_AXES, {
            Type: 'Primary',
            Danger: 'False',
            Size: 'Middle',
            Disabled: 'False'
          }),
          swapProperty: { name: 'Submit' }
        }
      ]
    });
  }

  return {
    type: 'FRAME',
    name: 'Drawer',
    elevation: 'drawer/base/elevation',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 378,
    fills: [{ variable: 'drawer/base/bg' }],
    bind: {
      paddingLeft: 'drawer/base/padding',
      paddingRight: 'drawer/base/padding',
      paddingTop: 'drawer/base/padding',
      paddingBottom: 'drawer/base/padding',
      itemSpacing: 'drawer/base/gap'
    },
    children
  };
}

const FORM_AXES: Axis[] = [
  { name: 'Layout', values: ['Vertical', 'Horizontal'] },
  { name: 'Required', values: ['False', 'True'] },
  { name: 'Status', values: ['Default', 'Error'] }
];

/** The middle-size field a form item wraps, in the status the item is showing. */
function formControl(status: string): string {
  return variantRef('Input', INPUT_AXES, { Size: 'Middle', Status: status, Disabled: 'False' });
}

function formVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const horizontal = combo.Layout === 'Horizontal';
  const error = combo.Status === 'Error';

  const label: RenderNode = {
    type: 'FRAME',
    name: 'Label',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'MIN',
      horizontalSizing: horizontal ? 'FIXED' : 'HUG',
      verticalSizing: 'HUG'
    },
    width: horizontal ? 120 : undefined,
    fills: [],
    bind: { itemSpacing: 'form/base/gap' },
    children: [
      // antd puts the asterisk before the label, and it is its own node so it can be hidden
      // without touching the label text.
      ...(combo.Required === 'True'
        ? [
            {
              type: 'TEXT' as const,
              name: 'Required',
              characters: '*',
              fontFamily,
              fontStyle: 'Regular',
              fills: [{ variable: 'form/base/required' }],
              bind: { fontSize: 'form/base/font-size-label' }
            }
          ]
        : []),
      {
        type: 'TEXT',
        name: 'Text',
        characters: 'Label',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'form/base/label' }],
        bind: { fontSize: 'form/base/font-size-label' },
        componentProperty: { name: 'Label', type: 'TEXT' }
      }
    ]
  };

  const control: RenderNode = {
    type: 'FRAME',
    name: 'Control',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
    fills: [],
    bind: { itemSpacing: 'form/base/gap' },
    children: [
      {
        type: 'FRAME',
        name: 'Field',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        // A real Input instance: a form that restated the input tokens would drift from Input
        // the first time Input changed.
        instanceOf: formControl(combo.Status),
        swapProperty: { name: 'Control' }
      },
      {
        type: 'TEXT',
        name: 'Help',
        characters: error ? 'Something is wrong with this.' : 'A hint about this field.',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: error ? 'form/base/error' : 'form/base/help' }],
        bind: { fontSize: 'form/base/font-size-help' },
        componentProperty: { name: 'Help', type: 'TEXT' }
      }
    ]
  };

  return {
    type: 'FRAME',
    name: 'Form item',
    layout: {
      direction: horizontal ? 'HORIZONTAL' : 'VERTICAL',
      align: horizontal ? 'MIN' : 'MIN',
      justify: 'MIN',
      horizontalSizing: 'FIXED',
      verticalSizing: 'HUG'
    },
    width: 480,
    fills: [],
    bind: { itemSpacing: horizontal ? 'form/base/gap-horizontal' : 'form/base/gap' },
    children: [label, control]
  };
}

const TABLE_AXES: Axis[] = [
  { name: 'Type', values: ['Header', 'Body'] },
  { name: 'Selected', values: ['False', 'True'] }
];

function tableVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const header = combo.Type === 'Header';
  const selected = combo.Selected === 'True' && !header;
  const surface = header ? 'header' : selected ? 'selected' : 'body';

  const children: RenderNode[] = [
    {
      type: 'TEXT',
      name: 'Text',
      characters: header ? 'Column' : 'Value',
      fontFamily,
      fontStyle: header ? 'Medium' : 'Regular',
      fills: [{ variable: `table/${surface}/fg` }],
      bind: { fontSize: 'table/base/font-size' },
      componentProperty: { name: 'Text', type: 'TEXT' }
    }
  ];

  // Only a column name can be sorted by, so only a header cell carries the control.
  if (header) {
    children.push({
      type: 'FRAME',
      name: 'Sort',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: 'table/header/fg' }],
      bind: { width: 'table/base/icon-size', height: 'table/base/icon-size' },
      instanceOf: icon('chevron-down')
    });
  }

  return {
    type: 'FRAME',
    name: 'Table cell',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 200,
    fills: [{ variable: `table/${surface}/bg` }],
    strokes: [{ variable: 'table/base/border' }],
    bind: {
      paddingLeft: 'table/base/padding-x',
      paddingRight: 'table/base/padding-x',
      paddingTop: 'table/base/padding-y',
      paddingBottom: 'table/base/padding-y',
      itemSpacing: 'table/base/gap',
      strokeWeight: 'table/base/border-width'
    },
    children
  };
}

const MENU_AXES: Axis[] = [
  { name: 'State', values: ['Default', 'Selected', 'Disabled'] },
  { name: 'Submenu', values: ['False', 'True'] }
];

function menuVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const selected = combo.State === 'Selected';
  const disabled = combo.State === 'Disabled';
  const labelColour = disabled ? 'menu/base/fg-disabled' : selected ? 'menu/selected/fg' : 'menu/base/fg';

  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Indicator',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FILL' },
      // Present on every row so the item keeps its width; painted only on the one you are on.
      fills: selected ? [{ variable: 'menu/base/indicator' }] : [],
      bind: { width: 'menu/base/indicator-width' }
    },
    {
      type: 'FRAME',
      name: 'Icon',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: labelColour }],
      bind: { width: 'menu/base/icon-size', height: 'menu/base/icon-size' },
      instanceOf: icon('add'),
      swapProperty: { name: 'Icon' }
    },
    {
      type: 'TEXT',
      name: 'Label',
      characters: 'Menu item',
      fontFamily,
      fontStyle: selected ? 'Medium' : 'Regular',
      fills: [{ variable: labelColour }],
      bind: { fontSize: 'menu/base/font-size' },
      componentProperty: { name: 'Label', type: 'TEXT' }
    }
  ];

  if (combo.Submenu === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Chevron',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: labelColour }],
      bind: { width: 'dropdown/base/icon-size', height: 'dropdown/base/icon-size' },
      instanceOf: icon('chevron-right')
    });
  }

  return {
    type: 'FRAME',
    name: 'Menu item',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 240,
    fills: [{ variable: selected ? 'menu/selected/bg' : 'menu/base/bg' }],
    bind: {
      paddingRight: 'menu/base/padding-x',
      paddingTop: 'menu/base/padding-y',
      paddingBottom: 'menu/base/padding-y',
      itemSpacing: 'menu/base/gap',
      cornerRadius: 'menu/base/radius'
    },
    children
  };
}

const DROPDOWN_AXES: Axis[] = [
  { name: 'State', values: ['Default', 'Selected', 'Disabled', 'Danger'] },
  { name: 'Icon', values: ['False', 'True'] }
];

function dropdownVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const state = combo.State;
  const surface = state === 'Selected' ? 'selected' : state === 'Danger' ? 'danger' : 'base';
  const labelColour =
    state === 'Disabled'
      ? 'dropdown/base/fg-disabled'
      : state === 'Selected'
        ? 'dropdown/selected/fg'
        : state === 'Danger'
          ? 'dropdown/danger/fg'
          : 'dropdown/base/fg';

  const children: RenderNode[] = [];
  if (combo.Icon === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Icon',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: labelColour }],
      bind: { width: 'dropdown/base/icon-size', height: 'dropdown/base/icon-size' },
      instanceOf: icon('add'),
      swapProperty: { name: 'Icon' }
    });
  }
  children.push({
    type: 'TEXT',
    name: 'Label',
    characters: 'Option',
    fontFamily,
    fontStyle: state === 'Selected' ? 'Medium' : 'Regular',
    fills: [{ variable: labelColour }],
    bind: { fontSize: 'dropdown/base/font-size' },
    componentProperty: { name: 'Label', type: 'TEXT' }
  });

  return {
    type: 'FRAME',
    name: 'Dropdown item',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 200,
    fills: [{ variable: `dropdown/${surface}/bg` }],
    bind: {
      paddingLeft: 'dropdown/base/padding-x',
      paddingRight: 'dropdown/base/padding-x',
      paddingTop: 'dropdown/base/padding-y',
      paddingBottom: 'dropdown/base/padding-y',
      itemSpacing: 'dropdown/base/gap',
      cornerRadius: 'dropdown/base/radius'
    },
    children
  };
}

const PICKER_AXES: Axis[] = [
  { name: 'Size', values: ['Large', 'Middle', 'Small'] },
  { name: 'Status', values: ['Default', 'Error'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

/**
 * A picker is an Input wearing an icon at its end — a calendar for dates, a clock for times.
 * Both inherit every input token rather than restating them, and only the icon is their own.
 */
function pickerVariant(
  combo: Record<string, string>,
  fontFamily: string,
  icon: IconResolver,
  // Four fields share this shape, and they share the token names too: every picker names its
  // trailing glyph `fg-icon`, so the helper never has to know which one it is building.
  family: 'date-picker' | 'time-picker' | 'cascader' | 'tree-select',
  role: IconRole
): RenderNode {
  const disabled = combo.Disabled === 'True';
  const field = inputVariant(combo, fontFamily, icon);

  return {
    ...field,
    name: { 'date-picker': 'Date picker', 'time-picker': 'Time picker', cascader: 'Cascader', 'tree-select': 'Tree select' }[family],
    children: [
      // A field with a trailing glyph of its own has no room for antd's suffix slot, so both
      // affixes are dropped and the glyph takes the end.
      ...(field.children ?? []).filter((child) => child.name !== 'Prefix' && child.name !== 'Suffix'),
      {
        type: 'FRAME',
        name: 'Icon',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: disabled ? `${family}/base/fg-icon-disabled` : `${family}/base/fg-icon` }],
        bind: { width: `${family}/base/icon-size`, height: `${family}/base/icon-size` },
        instanceOf: icon(role)
      }
    ]
  };
}

const UPLOAD_AXES: Axis[] = [
  { name: 'Type', values: ['Button', 'Drag'] },
  { name: 'Status', values: ['Default', 'Error'] }
];

function uploadVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const error = combo.Status === 'Error';

  // The button form is a real Button instance with a file line under it; the drag form is an
  // area you drop onto. Same component, two ways in, as antd has it.
  if (combo.Type === 'Button') {
    return {
      type: 'FRAME',
      name: 'Upload',
      layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
      fills: [],
      bind: { itemSpacing: 'upload/base/gap' },
      children: [
        {
          type: 'FRAME',
          name: 'Trigger',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
          fills: [],
          instanceOf: variantRef('Button', BUTTON_AXES, {
            Type: 'Default',
            Danger: 'False',
            Size: 'Middle',
            Disabled: 'False'
          }),
          swapProperty: { name: 'Trigger' }
        },
        {
          type: 'TEXT',
          name: 'File',
          characters: error ? 'report.pdf — upload failed' : 'report.pdf',
          fontFamily,
          fontStyle: 'Regular',
          fills: [{ variable: error ? 'upload/base/fg-error' : 'upload/base/fg-file' }],
          bind: { fontSize: 'upload/base/font-size' },
          componentProperty: { name: 'File', type: 'TEXT' }
        }
      ]
    };
  }

  return {
    type: 'FRAME',
    name: 'Upload',
    layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 420,
    fills: [{ variable: 'upload/base/bg' }],
    strokes: [{ variable: error ? 'upload/base/fg-error' : 'upload/base/border' }],
    // antd draws the drop area with a dashed edge, which is what says "put something here".
    dashPattern: [6, 4],
    bind: {
      paddingLeft: 'upload/base/padding',
      paddingRight: 'upload/base/padding',
      paddingTop: 'upload/base/padding',
      paddingBottom: 'upload/base/padding',
      itemSpacing: 'upload/base/gap',
      cornerRadius: 'upload/base/radius',
      strokeWeight: 'upload/base/border-width'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Icon',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: error ? 'upload/base/fg-error' : 'upload/base/fg' }],
        bind: { width: 'upload/base/icon-size', height: 'upload/base/icon-size' },
        instanceOf: icon('upload')
      },
      {
        type: 'TEXT',
        name: 'File',
        characters: error ? 'That file would not go.' : 'Drop a file here',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: error ? 'upload/base/fg-error' : 'upload/base/fg' }],
        bind: { fontSize: 'upload/base/font-size' },
        componentProperty: { name: 'File', type: 'TEXT' }
      }
    ]
  };
}

const LIST_AXES: Axis[] = [
  { name: 'Avatar', values: ['True', 'False'] },
  { name: 'Description', values: ['True', 'False'] },
  { name: 'Action', values: ['False', 'True'] }
];

function listVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const children: RenderNode[] = [];

  if (combo.Avatar === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Avatar',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
      fills: [],
      // A real Avatar instance rather than a circle drawn again here.
      instanceOf: variantRef('Avatar', AVATAR_AXES, { Size: 'Default', Shape: 'Circle' }),
      swapProperty: { name: 'Avatar' }
    });
  }

  const text: RenderNode[] = [
    {
      type: 'TEXT',
      name: 'Title',
      characters: 'List item',
      fontFamily,
      fontStyle: 'Medium',
      fills: [{ variable: 'list/base/fg' }],
      bind: { fontSize: 'list/base/font-size' },
      componentProperty: { name: 'Title', type: 'TEXT' }
    }
  ];
  if (combo.Description === 'True') {
    text.push({
      type: 'TEXT',
      name: 'Description',
      characters: 'A line about it.',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'list/base/fg-description' }],
      bind: { fontSize: 'list/base/font-size-description' },
      componentProperty: { name: 'Description', type: 'TEXT' }
    });
  }

  children.push({
    type: 'FRAME',
    name: 'Content',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'CENTER', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
    fills: [],
    bind: { itemSpacing: 'list/base/gap-text' },
    children: text
  });

  if (combo.Action === 'True') {
    children.push({
      type: 'FRAME',
      name: 'Action',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: 'list/base/fg-action' }],
      bind: { width: 'list/base/icon-size', height: 'list/base/icon-size' },
      instanceOf: icon('more')
    });
  }

  return {
    type: 'FRAME',
    name: 'List item',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 480,
    fills: [{ variable: 'list/base/bg' }],
    strokes: [{ variable: 'list/base/border' }],
    bind: {
      paddingLeft: 'list/base/padding-x',
      paddingRight: 'list/base/padding-x',
      paddingTop: 'list/base/padding-y',
      paddingBottom: 'list/base/padding-y',
      itemSpacing: 'list/base/gap',
      strokeWeight: 'list/base/border-width'
    },
    children
  };
}

const DESCRIPTIONS_AXES: Axis[] = [
  { name: 'Layout', values: ['Vertical', 'Horizontal'] },
  { name: 'Bordered', values: ['False', 'True'] }
];

function descriptionsVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const horizontal = combo.Layout === 'Horizontal';
  const bordered = combo.Bordered === 'True';

  const label: RenderNode = {
    type: 'FRAME',
    name: 'Label',
    layout: {
      direction: 'HORIZONTAL',
      align: 'CENTER',
      justify: 'MIN',
      horizontalSizing: horizontal ? 'FIXED' : 'HUG',
      verticalSizing: 'HUG'
    },
    width: horizontal ? 140 : undefined,
    // A bordered pair fills its label cell; an unbordered one is just two lines of text.
    fills: bordered ? [{ variable: 'descriptions/base/bg-label' }] : [],
    bind: bordered
      ? {
          paddingLeft: 'descriptions/base/padding-x',
          paddingRight: 'descriptions/base/padding-x',
          paddingTop: 'descriptions/base/padding-y',
          paddingBottom: 'descriptions/base/padding-y'
        }
      : undefined,
    children: [
      {
        type: 'TEXT',
        name: 'Text',
        characters: 'Label',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'descriptions/base/fg-label' }],
        bind: { fontSize: 'descriptions/base/font-size' },
        componentProperty: { name: 'Label', type: 'TEXT' }
      }
    ]
  };

  const value: RenderNode = {
    type: 'FRAME',
    name: 'Value',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
    fills: [],
    bind: bordered
      ? {
          paddingLeft: 'descriptions/base/padding-x',
          paddingRight: 'descriptions/base/padding-x',
          paddingTop: 'descriptions/base/padding-y',
          paddingBottom: 'descriptions/base/padding-y'
        }
      : undefined,
    children: [
      {
        type: 'TEXT',
        name: 'Text',
        characters: 'Value',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'descriptions/base/fg' }],
        bind: { fontSize: 'descriptions/base/font-size' },
        componentProperty: { name: 'Value', type: 'TEXT' }
      }
    ]
  };

  return {
    type: 'FRAME',
    name: 'Descriptions item',
    layout: {
      direction: horizontal ? 'HORIZONTAL' : 'VERTICAL',
      align: 'MIN',
      justify: 'MIN',
      horizontalSizing: 'FIXED',
      verticalSizing: 'HUG'
    },
    width: 420,
    fills: [{ variable: 'descriptions/base/bg' }],
    strokes: bordered ? [{ variable: 'descriptions/base/border' }] : [],
    bind: {
      itemSpacing: bordered ? undefined : 'descriptions/base/gap',
      strokeWeight: bordered ? 'descriptions/base/border-width' : undefined
    },
    children: [label, value]
  };
}

const POPOVER_AXES: Axis[] = [
  { name: 'Placement', values: ['Top', 'Right', 'Bottom', 'Left'] },
  { name: 'Title', values: ['True', 'False'] }
];

function popoverVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const vertical = combo.Placement === 'Top' || combo.Placement === 'Bottom';
  const arrowFirst = combo.Placement === 'Bottom' || combo.Placement === 'Right';

  const content: RenderNode[] = [];
  if (combo.Title === 'True') {
    content.push({
      type: 'TEXT',
      name: 'Title',
      characters: 'Title',
      fontFamily,
      fontStyle: 'Medium',
      fills: [{ variable: 'popover/base/fg' }],
      bind: { fontSize: 'popover/base/font-size-title' },
      componentProperty: { name: 'Title', type: 'TEXT' }
    });
  }
  content.push({
    type: 'TEXT',
    name: 'Body',
    characters: 'Some more about it.',
    fontFamily,
    fontStyle: 'Regular',
    fills: [{ variable: 'popover/base/fg-body' }],
    bind: { fontSize: 'popover/base/font-size-body' },
    componentProperty: { name: 'Body', type: 'TEXT' }
  });

  const bubble: RenderNode = {
    type: 'FRAME',
    name: 'Bubble',
    elevation: 'popover/base/elevation',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 240,
    fills: [{ variable: 'popover/base/bg' }],
    bind: {
      paddingLeft: 'popover/base/padding',
      paddingRight: 'popover/base/padding',
      paddingTop: 'popover/base/padding',
      paddingBottom: 'popover/base/padding',
      itemSpacing: 'popover/base/gap',
      cornerRadius: 'popover/base/radius'
    },
    children: content
  };

  const arrow: RenderNode = {
    type: 'FRAME',
    name: 'Arrow',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    fills: [{ variable: 'popover/base/bg' }],
    bind: { width: 'popover/base/arrow-size', height: 'popover/base/arrow-size' }
  };

  return {
    type: 'FRAME',
    name: 'Popover',
    layout: {
      direction: vertical ? 'VERTICAL' : 'HORIZONTAL',
      align: 'CENTER',
      justify: 'CENTER',
      horizontalSizing: 'HUG',
      verticalSizing: 'HUG'
    },
    fills: [],
    children: arrowFirst ? [arrow, bubble] : [bubble, arrow]
  };
}

const RATE_AXES: Axis[] = [
  { name: 'Filled', values: ['True', 'False'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function rateVariant(combo: Record<string, string>, icon: IconResolver): RenderNode {
  const filled = combo.Filled === 'True';
  const disabled = combo.Disabled === 'True';

  return {
    type: 'FRAME',
    name: 'Star',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    // The set models one star; a rating is assembled from instances of it.
    fills: [
      { variable: disabled ? 'rate/base/fg-disabled' : filled ? 'rate/base/fg' : 'rate/base/fg-empty' }
    ],
    bind: { width: 'rate/base/icon-size', height: 'rate/base/icon-size' },
    instanceOf: icon('star')
  };
}

const TREE_AXES: Axis[] = [
  { name: 'State', values: ['Default', 'Selected', 'Disabled'] },
  { name: 'Expandable', values: ['True', 'False'] }
];

function treeVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const selected = combo.State === 'Selected';
  const disabled = combo.State === 'Disabled';
  const labelColour = disabled ? 'tree/base/fg-disabled' : selected ? 'tree/selected/fg' : 'tree/base/fg';

  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Chevron',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      // A leaf keeps the box and loses the chevron, so every node in a tree lines up.
      fills: combo.Expandable === 'True' ? [{ variable: labelColour }] : [],
      bind: { width: 'tree/base/icon-size', height: 'tree/base/icon-size' },
      instanceOf: combo.Expandable === 'True' ? icon('chevron-right') : null
    },
    {
      type: 'FRAME',
      name: 'Checkbox',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
      fills: [],
      // A real Checkbox instance: a tree that drew its own box would drift from Checkbox.
      instanceOf: variantRef('Checkbox', CHECKBOX_AXES, {
        Checked: selected ? 'True' : 'False',
        Disabled: disabled ? 'True' : 'False'
      }),
      swapProperty: { name: 'Checkbox' }
    },
    {
      type: 'TEXT',
      name: 'Label',
      characters: 'Node',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: labelColour }],
      bind: { fontSize: 'tree/base/font-size' },
      componentProperty: { name: 'Label', type: 'TEXT' }
    }
  ];

  return {
    type: 'FRAME',
    name: 'Tree node',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [{ variable: selected ? 'tree/selected/bg' : 'tree/base/bg' }],
    bind: {
      paddingLeft: 'tree/base/padding-x',
      paddingRight: 'tree/base/padding-x',
      paddingTop: 'tree/base/padding-y',
      paddingBottom: 'tree/base/padding-y',
      itemSpacing: 'tree/base/gap',
      cornerRadius: 'tree/base/radius'
    },
    children
  };
}

const ANCHOR_AXES: Axis[] = [{ name: 'Active', values: ['False', 'True'] }];

function anchorVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const active = combo.Active === 'True';

  return {
    type: 'FRAME',
    name: 'Anchor link',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 200,
    fills: [],
    bind: { itemSpacing: 'anchor/base/padding-y' },
    children: [
      {
        type: 'FRAME',
        name: 'Rail',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FILL' },
        // The rail runs the whole way and only changes colour, so the links never shift sideways
        // as you scroll past them.
        fills: [{ variable: active ? 'anchor/active/rail' : 'anchor/base/rail' }],
        bind: { width: 'anchor/base/rail-width' }
      },
      {
        type: 'FRAME',
        name: 'Content',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        bind: {
          paddingLeft: 'anchor/base/padding-x',
          paddingTop: 'anchor/base/padding-y',
          paddingBottom: 'anchor/base/padding-y'
        },
        children: [
          {
            type: 'TEXT',
            name: 'Label',
            characters: 'Section',
            fontFamily,
            fontStyle: active ? 'Medium' : 'Regular',
            fills: [{ variable: active ? 'anchor/active/fg' : 'anchor/base/fg' }],
            bind: { fontSize: 'anchor/base/font-size' },
            componentProperty: { name: 'Label', type: 'TEXT' }
          }
        ]
      }
    ]
  };
}

const TYPOGRAPHY_AXES: Axis[] = [
  { name: 'Type', values: ['Default', 'Secondary', 'Success', 'Warning', 'Danger', 'Disabled', 'Link'] },
  { name: 'Strong', values: ['False', 'True'] }
];

function typographyVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const role = combo.Type === 'Default' ? 'base' : combo.Type.toLowerCase();

  return {
    type: 'TEXT',
    name: 'Text',
    characters: 'Text',
    fontFamily,
    fontStyle: combo.Strong === 'True' ? 'Medium' : 'Regular',
    // Size and leading come from the text styles; what this set carries is what the text means.
    fills: [{ variable: `typography/${role}/fg` }],
    bind: { fontSize: 'typography/base/font-size' },
    componentProperty: { name: 'Text', type: 'TEXT' }
  };
}

const FLOAT_BUTTON_AXES: Axis[] = [
  { name: 'Type', values: ['Default', 'Primary'] },
  { name: 'Shape', values: ['Circle', 'Square'] }
];

function floatButtonVariant(combo: Record<string, string>, icon: IconResolver): RenderNode {
  const role = combo.Type === 'Primary' ? 'primary' : 'base';

  return {
    type: 'FRAME',
    name: 'Float button',
    elevation: 'float-button/base/elevation',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    fills: [{ variable: `float-button/${role}/bg` }],
    bind: {
      width: 'float-button/base/size',
      height: 'float-button/base/size',
      cornerRadius: combo.Shape === 'Circle' ? 'float-button/base/radius' : 'float-button/base/radius-square'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Icon',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: `float-button/${role}/fg` }],
        bind: { width: 'float-button/base/icon-size', height: 'float-button/base/icon-size' },
        instanceOf: icon('add'),
        swapProperty: { name: 'Icon' }
      }
    ]
  };
}

const CALENDAR_AXES: Axis[] = [
  { name: 'State', values: ['Default', 'Today', 'Selected'] },
  { name: 'Month', values: ['In', 'Out'] }
];

function calendarVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const selected = combo.State === 'Selected';
  const today = combo.State === 'Today';
  const outside = combo.Month === 'Out';

  return {
    type: 'FRAME',
    name: 'Day',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    fills: [{ variable: selected ? 'calendar/selected/bg' : 'calendar/base/bg' }],
    // Today is a ring rather than a fill, so it can be today *and* the day you picked at once.
    strokes: today && !selected ? [{ variable: 'calendar/base/border-today' }] : [],
    bind: {
      width: 'calendar/base/size',
      height: 'calendar/base/size',
      cornerRadius: 'calendar/base/radius',
      strokeWeight: today && !selected ? 'calendar/base/border-width' : undefined
    },
    children: [
      {
        type: 'TEXT',
        name: 'Date',
        characters: '13',
        fontFamily,
        fontStyle: selected || today ? 'Medium' : 'Regular',
        fills: [
          { variable: selected ? 'calendar/selected/fg' : outside ? 'calendar/base/fg-outside' : 'calendar/base/fg' }
        ],
        bind: { fontSize: 'calendar/base/font-size' },
        componentProperty: { name: 'Date', type: 'TEXT' }
      }
    ]
  };
}

const CAROUSEL_AXES: Axis[] = [{ name: 'Active', values: ['False', 'True'] }];

function carouselVariant(combo: Record<string, string>): RenderNode {
  const active = combo.Active === 'True';

  return {
    type: 'FRAME',
    name: 'Dot',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    // The active dot is wider rather than a different shape, which is how antd draws it.
    width: active ? 24 : 16,
    fills: [{ variable: active ? 'carousel/active/dot' : 'carousel/base/dot' }],
    bind: { height: 'carousel/base/dot-height', cornerRadius: 'carousel/base/radius' }
  };
}

const IMAGE_AXES: Axis[] = [{ name: 'State', values: ['Placeholder', 'Error'] }];

function imageVariant(combo: Record<string, string>, icon: IconResolver): RenderNode {
  const error = combo.State === 'Error';

  return {
    type: 'FRAME',
    name: 'Image',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    width: 240,
    height: 160,
    fills: [{ variable: 'image/base/bg' }],
    bind: { cornerRadius: 'image/base/radius' },
    children: [
      {
        type: 'FRAME',
        name: 'Stand-in',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        fills: [{ variable: error ? 'image/base/fg-error' : 'image/base/fg' }],
        bind: { width: 'image/base/icon-size', height: 'image/base/icon-size' },
        instanceOf: icon(error ? 'close' : 'image')
      }
    ]
  };
}

const QRCODE_AXES: Axis[] = [{ name: 'State', values: ['Default', 'Expired'] }];

function qrcodeVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const expired = combo.State === 'Expired';

  const children: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Code',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FILL', verticalSizing: 'FILL' },
      // The code itself is generated, never drawn here: a fake one would scan to nothing.
      fills: [{ variable: 'qrcode/base/fg' }]
    }
  ];

  if (expired) {
    children.push({
      type: 'FRAME',
      name: 'Mask',
      layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FILL', verticalSizing: 'FILL' },
      fills: [{ variable: 'qrcode/base/bg-mask' }],
      bind: { itemSpacing: 'qrcode/base/gap' },
      children: [
        {
          type: 'FRAME',
          name: 'Reload',
          layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
          fills: [{ variable: 'qrcode/base/fg-mask' }],
          bind: { width: 'qrcode/base/icon-size', height: 'qrcode/base/icon-size' },
          instanceOf: icon('reload')
        },
        {
          type: 'TEXT',
          name: 'Text',
          characters: 'Expired — tap to refresh',
          fontFamily,
          fontStyle: 'Regular',
          fills: [{ variable: 'qrcode/base/fg-mask' }],
          bind: { fontSize: 'qrcode/base/font-size' },
          componentProperty: { name: 'Text', type: 'TEXT' }
        }
      ]
    });
  }

  return {
    type: 'FRAME',
    name: 'QR code',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    width: 160,
    height: 160,
    fills: [{ variable: 'qrcode/base/bg' }],
    strokes: [{ variable: 'qrcode/base/border' }],
    bind: {
      paddingLeft: 'qrcode/base/padding',
      paddingRight: 'qrcode/base/padding',
      paddingTop: 'qrcode/base/padding',
      paddingBottom: 'qrcode/base/padding',
      cornerRadius: 'qrcode/base/radius',
      strokeWeight: 'qrcode/base/border-width'
    },
    children
  };
}

const PAGE_HEADER_AXES: Axis[] = [
  { name: 'Back', values: ['True', 'False'] },
  { name: 'Subtitle', values: ['True', 'False'] }
];

function pageHeaderVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const heading: RenderNode[] = [];
  if (combo.Back === 'True') {
    heading.push({
      type: 'FRAME',
      name: 'Back',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
      fills: [{ variable: 'page-header/base/fg-back' }],
      bind: { width: 'page-header/base/icon-size', height: 'page-header/base/icon-size' },
      instanceOf: icon('chevron-left')
    });
  }
  heading.push({
    type: 'TEXT',
    name: 'Title',
    characters: 'Page title',
    fontFamily,
    fontStyle: 'Medium',
    fills: [{ variable: 'page-header/base/fg' }],
    bind: { fontSize: 'page-header/base/font-size-title' },
    componentProperty: { name: 'Title', type: 'TEXT' }
  });
  if (combo.Subtitle === 'True') {
    heading.push({
      type: 'TEXT',
      name: 'Subtitle',
      characters: 'What this page is about',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'page-header/base/fg-subtitle' }],
      bind: { fontSize: 'page-header/base/font-size-subtitle' },
      componentProperty: { name: 'Subtitle', type: 'TEXT' }
    });
  }

  return {
    type: 'FRAME',
    name: 'Page header',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'SPACE_BETWEEN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 720,
    fills: [{ variable: 'page-header/base/bg' }],
    strokes: [{ variable: 'page-header/base/border' }],
    bind: {
      paddingLeft: 'page-header/base/padding-x',
      paddingRight: 'page-header/base/padding-x',
      paddingTop: 'page-header/base/padding-y',
      paddingBottom: 'page-header/base/padding-y',
      itemSpacing: 'page-header/base/gap',
      strokeWeight: 'page-header/base/border-width'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Heading',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'page-header/base/gap' },
        children: heading
      },
      {
        type: 'FRAME',
        name: 'Actions',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MAX', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'page-header/base/gap' },
        children: [
          {
            type: 'FRAME',
            name: 'Action',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
            fills: [],
            instanceOf: variantRef('Button', BUTTON_AXES, {
              Type: 'Primary',
              Danger: 'False',
              Size: 'Middle',
              Disabled: 'False'
            }),
            swapProperty: { name: 'Action' }
          }
        ]
      }
    ]
  };
}

const TOUR_AXES: Axis[] = [{ name: 'Step', values: ['First', 'Middle', 'Last'] }];

function tourVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const last = combo.Step === 'Last';
  const first = combo.Step === 'First';

  const actions: RenderNode[] = [];
  // There is nowhere to go back to from the first stop, so it carries no Previous.
  if (!first) {
    actions.push({
      type: 'FRAME',
      name: 'Previous',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
      fills: [],
      instanceOf: variantRef('Button', BUTTON_AXES, {
        Type: 'Default',
        Danger: 'False',
        Size: 'Small',
        Disabled: 'False'
      }),
      swapProperty: { name: 'Previous' }
    });
  }
  actions.push({
    type: 'FRAME',
    name: 'Next',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    instanceOf: variantRef('Button', BUTTON_AXES, {
      Type: 'Primary',
      Danger: 'False',
      Size: 'Small',
      Disabled: 'False'
    }),
    swapProperty: { name: 'Next' }
  });

  return {
    type: 'FRAME',
    name: 'Tour',
    elevation: 'tour/base/elevation',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 320,
    fills: [{ variable: 'tour/base/bg' }],
    bind: {
      paddingLeft: 'tour/base/padding',
      paddingRight: 'tour/base/padding',
      paddingTop: 'tour/base/padding',
      paddingBottom: 'tour/base/padding',
      itemSpacing: 'tour/base/gap',
      cornerRadius: 'tour/base/radius'
    },
    children: [
      {
        type: 'TEXT',
        name: 'Title',
        characters: 'This is the thing',
        fontFamily,
        fontStyle: 'Medium',
        fills: [{ variable: 'tour/base/fg' }],
        bind: { fontSize: 'tour/base/font-size-title' },
        componentProperty: { name: 'Title', type: 'TEXT' }
      },
      {
        type: 'TEXT',
        name: 'Body',
        characters: 'And this is what it does.',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'tour/base/fg-body' }],
        bind: { fontSize: 'tour/base/font-size-body' },
        componentProperty: { name: 'Body', type: 'TEXT' }
      },
      {
        type: 'FRAME',
        name: 'Footer',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'SPACE_BETWEEN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'tour/base/gap' },
        children: [
          {
            type: 'TEXT',
            name: 'Step',
            characters: last ? '3 of 3' : first ? '1 of 3' : '2 of 3',
            fontFamily,
            fontStyle: 'Regular',
            fills: [{ variable: 'tour/base/fg-step' }],
            bind: { fontSize: 'tour/base/font-size-body' },
            componentProperty: { name: 'Step', type: 'TEXT' }
          },
          {
            type: 'FRAME',
            name: 'Actions',
            layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MAX', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
            fills: [],
            bind: { itemSpacing: 'tour/base/gap' },
            children: actions
          }
        ]
      }
    ]
  };
}

const COMMENT_AXES: Axis[] = [{ name: 'Actions', values: ['True', 'False'] }];

function commentVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const content: RenderNode[] = [
    {
      type: 'FRAME',
      name: 'Author line',
      layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
      fills: [],
      bind: { itemSpacing: 'comment/base/gap-text' },
      children: [
        {
          type: 'TEXT',
          name: 'Author',
          characters: 'Someone',
          fontFamily,
          fontStyle: 'Medium',
          fills: [{ variable: 'comment/base/fg-author' }],
          bind: { fontSize: 'comment/base/font-size-meta' },
          componentProperty: { name: 'Author', type: 'TEXT' }
        },
        {
          type: 'TEXT',
          name: 'Meta',
          characters: '2 hours ago',
          fontFamily,
          fontStyle: 'Regular',
          fills: [{ variable: 'comment/base/fg-meta' }],
          bind: { fontSize: 'comment/base/font-size-meta' },
          componentProperty: { name: 'Meta', type: 'TEXT' }
        }
      ]
    },
    {
      type: 'TEXT',
      name: 'Body',
      characters: 'What they said about it.',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'comment/base/fg' }],
      bind: { fontSize: 'comment/base/font-size' },
      componentProperty: { name: 'Body', type: 'TEXT' }
    }
  ];

  if (combo.Actions === 'True') {
    content.push({
      type: 'TEXT',
      name: 'Actions',
      characters: 'Reply',
      fontFamily,
      fontStyle: 'Regular',
      fills: [{ variable: 'comment/base/fg-action' }],
      bind: { fontSize: 'comment/base/font-size-meta' },
      componentProperty: { name: 'Actions', type: 'TEXT' }
    });
  }

  return {
    type: 'FRAME',
    name: 'Comment',
    layout: { direction: 'HORIZONTAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 480,
    fills: [{ variable: 'comment/base/bg' }],
    bind: { itemSpacing: 'comment/base/gap' },
    children: [
      {
        type: 'FRAME',
        name: 'Avatar',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
        fills: [],
        instanceOf: variantRef('Avatar', AVATAR_AXES, { Size: 'Default', Shape: 'Circle' }),
        swapProperty: { name: 'Avatar' }
      },
      {
        type: 'FRAME',
        name: 'Content',
        layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'comment/base/gap-text' },
        children: content
      }
    ]
  };
}

const TRANSFER_AXES: Axis[] = [{ name: 'Disabled', values: ['False', 'True'] }];

function transferVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const disabled = combo.Disabled === 'True';

  const panel = (name: string, title: string): RenderNode => ({
    type: 'FRAME',
    name,
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 200,
    fills: [{ variable: 'transfer/base/bg' }],
    strokes: [{ variable: 'transfer/base/border' }],
    bind: { cornerRadius: 'transfer/base/radius', strokeWeight: 'transfer/base/border-width' },
    children: [
      {
        type: 'FRAME',
        name: 'Header',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [{ variable: 'transfer/header/bg' }],
        bind: {
          paddingLeft: 'transfer/base/padding-x',
          paddingRight: 'transfer/base/padding-x',
          paddingTop: 'transfer/base/padding-y',
          paddingBottom: 'transfer/base/padding-y'
        },
        children: [
          {
            type: 'TEXT',
            name: 'Title',
            characters: title,
            fontFamily,
            fontStyle: 'Regular',
            fills: [{ variable: 'transfer/header/fg' }],
            bind: { fontSize: 'transfer/base/font-size' }
          }
        ]
      },
      {
        type: 'FRAME',
        name: 'Row',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        bind: {
          paddingLeft: 'transfer/base/padding-x',
          paddingRight: 'transfer/base/padding-x',
          paddingTop: 'transfer/base/padding-y',
          paddingBottom: 'transfer/base/padding-y'
        },
        children: [
          {
            type: 'TEXT',
            name: 'Text',
            characters: 'Item',
            fontFamily,
            fontStyle: 'Regular',
            fills: [{ variable: 'transfer/base/fg' }],
            bind: { fontSize: 'transfer/base/font-size' }
          }
        ]
      }
    ]
  });

  const arrow = (name: string, type: string): RenderNode => ({
    type: 'FRAME',
    name,
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    // Real Buttons, at the disabled state the whole control is in.
    instanceOf: variantRef('Button', BUTTON_AXES, {
      Type: type,
      Danger: 'False',
      Size: 'Small',
      Disabled: disabled ? 'True' : 'False'
    })
  });

  return {
    type: 'FRAME',
    name: 'Transfer',
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
    fills: [],
    bind: { itemSpacing: 'transfer/base/gap' },
    children: [
      panel('Source', 'Available'),
      {
        type: 'FRAME',
        name: 'Arrows',
        layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'HUG', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: 'transfer/base/padding-y' },
        children: [arrow('To target', 'Primary'), arrow('To source', 'Default')]
      },
      panel('Target', 'Chosen')
    ]
  };
}

const FLEX_AXES: Axis[] = [
  { name: 'Direction', values: ['Horizontal', 'Vertical'] },
  { name: 'Align', values: ['Start', 'Center'] },
  { name: 'Justify', values: ['Start', 'Between'] }
];

function layoutLabel(name: string, characters: string, fontFamily: string): RenderNode {
  return {
    type: 'TEXT',
    name,
    characters,
    fontFamily,
    fontStyle: 'Regular',
    fills: [{ variable: 'layout/base/fg' }],
    bind: { fontSize: 'layout/base/font-size' }
  };
}

function layoutChip(name: string, label: string, fontFamily: string): RenderNode {
  return {
    type: 'FRAME',
    name,
    layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    width: 72,
    height: 40,
    fills: [{ variable: 'layout/accent/bg' }],
    strokes: [{ variable: 'layout/base/border' }],
    bind: {
      cornerRadius: 'layout/base/radius',
      strokeWeight: 'layout/base/border-width',
      paddingLeft: 'layout/base/padding',
      paddingRight: 'layout/base/padding'
    },
    children: [layoutLabel('Label', label, fontFamily)]
  };
}

function flexVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  return {
    type: 'FRAME',
    name: 'Flex',
    layout: {
      direction: combo.Direction === 'Vertical' ? 'VERTICAL' : 'HORIZONTAL',
      align: combo.Align === 'Center' ? 'CENTER' : 'MIN',
      justify: combo.Justify === 'Between' ? 'SPACE_BETWEEN' : 'MIN',
      horizontalSizing: 'FIXED',
      verticalSizing: 'HUG'
    },
    width: 280,
    fills: [{ variable: 'layout/base/bg' }],
    strokes: [{ variable: 'layout/base/border' }],
    bind: {
      paddingLeft: 'layout/base/padding',
      paddingRight: 'layout/base/padding',
      paddingTop: 'layout/base/padding',
      paddingBottom: 'layout/base/padding',
      itemSpacing: 'layout/base/gap',
      cornerRadius: 'layout/base/radius',
      strokeWeight: 'layout/base/border-width'
    },
    children: [layoutChip('Item 1', '1', fontFamily), layoutChip('Item 2', '2', fontFamily), layoutChip('Item 3', '3', fontFamily)]
  };
}

const GRID_AXES: Axis[] = [
  { name: 'Columns', values: ['2', '3', '4'] },
  { name: 'Gap', values: ['Compact', 'Default'] }
];

function gridVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const count = Number(combo.Columns);
  return {
    type: 'FRAME',
    name: 'Grid',
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 360,
    fills: [{ variable: 'layout/base/bg' }],
    strokes: [{ variable: 'layout/base/border' }],
    bind: {
      paddingLeft: 'layout/base/padding',
      paddingRight: 'layout/base/padding',
      paddingTop: 'layout/base/padding',
      paddingBottom: 'layout/base/padding',
      itemSpacing: combo.Gap === 'Compact' ? 'tree/base/gap' : 'layout/base/gap',
      cornerRadius: 'layout/base/radius',
      strokeWeight: 'layout/base/border-width'
    },
    children: [
      {
        type: 'FRAME',
        name: 'Row',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'MIN', horizontalSizing: 'FILL', verticalSizing: 'HUG' },
        fills: [],
        bind: { itemSpacing: combo.Gap === 'Compact' ? 'tree/base/gap' : 'layout/base/gap' },
        children: Array.from({ length: count }, (_, index) => layoutChip(`Col ${index + 1}`, `${index + 1}`, fontFamily))
      }
    ]
  };
}

const LAYOUT_AXES: Axis[] = [{ name: 'Region', values: ['Header', 'Sider', 'Content', 'Footer'] }];

function layoutVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const vertical = combo.Region === 'Sider';
  return {
    type: 'FRAME',
    name: 'Layout',
    layout: { direction: vertical ? 'VERTICAL' : 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    width: vertical ? 96 : 280,
    height: vertical ? 180 : 72,
    fills: [{ variable: combo.Region === 'Content' ? 'layout/base/bg' : 'layout/accent/bg' }],
    strokes: [{ variable: 'layout/base/border' }],
    bind: {
      paddingLeft: 'layout/base/padding',
      paddingRight: 'layout/base/padding',
      paddingTop: 'layout/base/padding',
      paddingBottom: 'layout/base/padding',
      cornerRadius: 'layout/base/radius',
      strokeWeight: 'layout/base/border-width'
    },
    children: [
      {
        type: 'TEXT',
        name: 'Region',
        characters: combo.Region,
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'layout/base/fg' }],
        bind: { fontSize: 'layout/base/font-size' },
        componentProperty: { name: 'Region', type: 'TEXT' }
      }
    ]
  };
}

const SPACE_AXES: Axis[] = [
  { name: 'Direction', values: ['Horizontal', 'Vertical'] },
  { name: 'Size', values: ['Small', 'Middle', 'Large'] }
];

function spaceVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const gap = combo.Size === 'Small' ? 'tree/base/gap' : combo.Size === 'Large' ? 'layout/base/padding' : 'layout/base/gap';
  return {
    type: 'FRAME',
    name: 'Space',
    layout: {
      direction: combo.Direction === 'Vertical' ? 'VERTICAL' : 'HORIZONTAL',
      align: 'CENTER',
      justify: 'MIN',
      horizontalSizing: 'HUG',
      verticalSizing: 'HUG'
    },
    fills: [],
    bind: { itemSpacing: gap },
    children: [layoutChip('Item 1', 'A', fontFamily), layoutChip('Item 2', 'B', fontFamily), layoutChip('Item 3', 'C', fontFamily)]
  };
}

const SPLITTER_AXES: Axis[] = [{ name: 'Direction', values: ['Horizontal', 'Vertical'] }];

function splitterVariant(combo: Record<string, string>): RenderNode {
  const horizontal = combo.Direction === 'Horizontal';
  return {
    type: 'FRAME',
    name: 'Splitter',
    layout: { direction: horizontal ? 'HORIZONTAL' : 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    width: horizontal ? 240 : 120,
    height: horizontal ? 96 : 160,
    fills: [{ variable: 'layout/base/bg' }],
    strokes: [{ variable: 'layout/base/border' }],
    bind: { cornerRadius: 'layout/base/radius', strokeWeight: 'layout/base/border-width', itemSpacing: 'layout/base/gap' },
    children: [
      { type: 'FRAME', name: 'Pane A', layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FILL', verticalSizing: 'FILL' }, fills: [{ variable: 'layout/accent/bg' }] },
      {
        type: 'FRAME',
        name: 'Handle',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        width: horizontal ? 12 : 72,
        height: horizontal ? 72 : 12,
        fills: [{ variable: 'layout/splitter/line' }],
        bind: horizontal ? { width: 'layout/splitter/size' } : { height: 'layout/splitter/size' },
        children: [{ type: 'FRAME', name: 'Grip', width: horizontal ? 4 : 40, height: horizontal ? 40 : 4, fills: [{ variable: 'layout/splitter/handle' }], bind: { cornerRadius: 'float-button/base/radius' } }]
      },
      { type: 'FRAME', name: 'Pane B', layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FILL', verticalSizing: 'FILL' }, fills: [{ variable: 'layout/accent/bg' }] }
    ]
  };
}

const COLOR_PICKER_AXES: Axis[] = [
  { name: 'Size', values: ['Large', 'Middle', 'Small'] },
  { name: 'Disabled', values: ['False', 'True'] }
];

function autocompleteVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const node = selectVariant(combo, fontFamily, icon);
  return { ...node, name: 'AutoComplete' };
}

function mentionsVariant(combo: Record<string, string>, fontFamily: string, icon: IconResolver): RenderNode {
  const node = inputVariant(combo, fontFamily, icon);
  return { ...node, name: 'Mentions' };
}

function colorPickerVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  const field = inputVariant({ Size: combo.Size, Status: 'Default', Disabled: combo.Disabled }, fontFamily, () => null);
  const value = field.children?.find((child) => child.name === 'Value');
  return {
    ...field,
    name: 'ColorPicker',
    children: [
      {
        type: 'FRAME',
        name: 'Swatch',
        layout: { direction: 'HORIZONTAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
        width: 20,
        height: 20,
        fills: [{ variable: combo.Disabled === 'True' ? 'color-picker/base/checker' : 'color-picker/base/swatch' }],
        strokes: [{ variable: 'input/base/border' }],
        bind: { cornerRadius: 'input/base/radius', strokeWeight: 'input/base/border-width' }
      },
      ...(value ? [{ ...value, componentProperty: { name: 'Value' as const, type: 'TEXT' as const } }] : [])
    ]
  };
}

const WATERMARK_AXES: Axis[] = [{ name: 'Blocked', values: ['False', 'True'] }];

function watermarkVariant(combo: Record<string, string>, fontFamily: string): RenderNode {
  return {
    type: 'FRAME',
    name: 'Watermark',
    layout: { direction: 'VERTICAL', align: 'CENTER', justify: 'CENTER', horizontalSizing: 'FIXED', verticalSizing: 'FIXED' },
    width: 240,
    height: 120,
    fills: [{ variable: 'layout/base/bg' }],
    strokes: [{ variable: 'layout/base/border' }],
    bind: {
      paddingLeft: 'layout/base/padding',
      paddingRight: 'layout/base/padding',
      paddingTop: 'layout/base/padding',
      paddingBottom: 'layout/base/padding',
      itemSpacing: 'layout/base/gap',
      cornerRadius: 'layout/base/radius',
      strokeWeight: 'layout/base/border-width'
    },
    children: [
      layoutLabel('Content', 'Protected content', fontFamily),
      {
        type: 'TEXT',
        name: 'Mark',
        characters: combo.Blocked === 'True' ? 'CONFIDENTIAL' : 'HERTLS',
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: 'watermark/base/fg' }],
        bind: { fontSize: 'watermark/base/font-size' },
        componentProperty: { name: 'Text', type: 'TEXT' }
      }
    ]
  };
}

const AFFIX_AXES: Axis[] = [{ name: 'Offset', values: ['Top', 'Bottom'] }];
const APP_AXES: Axis[] = [{ name: 'Scope', values: ['Global', 'Scoped'] }];
const CONFIG_PROVIDER_AXES: Axis[] = [{ name: 'Theme', values: ['Light', 'Dark', 'Compact'] }];
const UTIL_AXES: Axis[] = [{ name: 'API', values: ['Theme', 'Token', 'Message', 'Version'] }];

function utilityVariant(name: string, family: string, value: string, fontFamily: string): RenderNode {
  return {
    type: 'FRAME',
    name,
    layout: { direction: 'VERTICAL', align: 'MIN', justify: 'MIN', horizontalSizing: 'FIXED', verticalSizing: 'HUG' },
    width: 240,
    fills: [{ variable: `${family}/base/bg` }],
    strokes: [{ variable: `${family}/base/border` }],
    elevation: `${family}/base/elevation`,
    bind: {
      paddingLeft: `${family}/base/padding`,
      paddingRight: `${family}/base/padding`,
      paddingTop: `${family}/base/padding`,
      paddingBottom: `${family}/base/padding`,
      itemSpacing: `${family}/base/gap`,
      cornerRadius: `${family}/base/radius`,
      strokeWeight: `${family}/base/border-width`
    },
    children: [
      {
        type: 'TEXT',
        name: 'Title',
        characters: name,
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: `${family}/base/fg` }],
        bind: { fontSize: `${family}/base/font-size-title` }
      },
      {
        type: 'TEXT',
        name: 'Value',
        characters: value,
        fontFamily,
        fontStyle: 'Regular',
        fills: [{ variable: `${family}/base/fg-secondary` }],
        bind: { fontSize: `${family}/base/font-size-body` },
        componentProperty: { name: 'Label', type: 'TEXT' }
      }
    ]
  };
}

/**
 * Which right-panel style, if any, already says what a Component-tier variable says.
 *
 * The chain is the library's own: a component variable aliases a Semantic role, and a style binds
 * that same role. So the lookup is two hops, and it fails cleanly for every component variable the
 * style sheet does not cover.
 */
function buildStyleResolver(library: TokenLibrary) {
  const componentCollection = library.variables.collections.find((collection) => collection.role === 'COMPONENT');
  const semanticOf = new Map<string, string>();
  for (const variable of componentCollection?.variables ?? []) {
    const value = Object.values(variable.valuesByMode)[0];
    const alias = asAlias(value);
    if (alias?.collectionName === 'Semantic') semanticOf.set(variable.name, alias.variableName);
  }

  const paintOf = new Map<string, string>();
  const textOf = new Map<string, string>();
  for (const binding of library.bindings) {
    if (binding.styleKind === 'PAINT' && binding.property === 'paints[0].color') {
      paintOf.set(binding.variableName, binding.styleName);
    }
    if (binding.styleKind === 'TEXT' && binding.property === 'fontSize') {
      textOf.set(binding.variableName, binding.styleName);
    }
  }
  const weightOf = new Map(library.styles.text.map((style) => [style.name, style.fontStyle]));
  const effectNames = new Set(library.styles.effect.map((style) => style.name));

  return {
    paint(variable: string | undefined): string | undefined {
      const semantic = variable ? semanticOf.get(variable) : undefined;
      return semantic ? paintOf.get(semantic) : undefined;
    },
    /**
     * Found by the level's own name rather than by a binding, because an effect style binds a blur
     * and a colour — there is no "elevation level" field for it to bind. `elevation/surface/raised`
     * is drawn by `Effect/Elevation/Raised`, and a level with no style simply casts no shadow.
     */
    effect(variable: string | undefined): string | undefined {
      const semantic = variable ? semanticOf.get(variable) : undefined;
      const level = semantic?.split('/').pop();
      if (!level) return undefined;
      const name = `Effect/Elevation/${level.charAt(0).toUpperCase()}${level.slice(1)}`;
      return effectNames.has(name) ? name : undefined;
    },
    text(variable: string | undefined, fontStyle: string | undefined): string | undefined {
      const semantic = variable ? semanticOf.get(variable) : undefined;
      const style = semantic ? textOf.get(semantic) : undefined;
      // Only when the weight matches. Wearing Typography/Body/M would turn a Medium label Regular,
      // which is a worse answer than binding the size and keeping the weight.
      return style && weightOf.get(style) === fontStyle ? style : undefined;
    }
  };
}

type StyleResolver = ReturnType<typeof buildStyleResolver>;

/**
 * Annotates a finished node tree with the styles that cover it.
 *
 * Done as a pass over the tree rather than inside each of the fifty-eight builders: whether a
 * style exists is a property of the library, not of the component, and a builder that had to ask
 * would be answering the same question fifty-eight times.
 */
function withStyles(node: RenderNode, styles: StyleResolver): RenderNode {
  const paint = (fill: RenderFill): RenderFill => {
    const style = styles.paint(fill.variable);
    return style ? { ...fill, style } : fill;
  };

  const textStyle = node.type === 'TEXT' ? styles.text(node.bind?.fontSize, node.fontStyle) : undefined;

  return {
    ...node,
    fills: node.fills?.map(paint),
    strokes: node.strokes?.map(paint),
    effectStyle: styles.effect(node.elevation),
    textStyle,
    children: node.children?.map((child) => withStyles(child, styles))
  };
}

/** Runs the style pass over every variant of every set, once, at the point they are all built. */
function applyStyles(styles: StyleResolver, sets: ComponentSetSpec[]): ComponentSetSpec[] {
  return sets.map((set) => ({
    ...set,
    variants: set.variants.map((variant) => ({ ...variant, node: withStyles(variant.node, styles) }))
  }));
}

export function buildComponentsExport(library: TokenLibrary): FigmaComponentsExport {
  const fontFamily = deriveFontFamily(library);
  const styles = buildStyleResolver(library);
  // The first adopted set is the one `icon-family/default` points at, so it is the one the
  // components draw from. With none adopted every slot stays the placeholder box it was, and no
  // swap property is declared — a swap with nothing to swap to is a control that cannot work.
  const adopted = deriveIconLibrary(library)[0];
  const icon: IconResolver = (role) => (adopted ? iconComponentName(adopted.set, role) : null);
  const swap = (name: string, role: IconRole) =>
    adopted ? [{ name, type: 'INSTANCE_SWAP' as const, defaultValue: iconComponentName(adopted.set, role) }] : [];

  return {
    format: 'hertls.figma-components/1',
    name: library.meta.name,
    categories: COMPONENT_CATEGORIES,
    sets: applyStyles(styles, [
      {
        name: 'Button',
        category: 'General',
        description:
          'Ant Design Vue Button. Type, size and disabled are props, so they are variants; the label and whether an icon shows are per-instance, so they are component properties.',
        axes: BUTTON_AXES,
        properties: [
          { name: 'Label', type: 'TEXT', defaultValue: 'Button' },
          { name: 'Show icon', type: 'BOOLEAN', defaultValue: false },
          { name: 'Loading', type: 'BOOLEAN', defaultValue: false },
          ...swap('Icon', 'add')
        ],
        variants: expand(BUTTON_AXES).map((variant) => ({ variant, node: buttonVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Input',
        category: 'Data Entry',
        description:
          'Ant Design Vue Input. Status covers the default and error cases the token layer models; warning has no border token yet and is left out rather than faked.',
        axes: INPUT_AXES,
        properties: [
          { name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' },
          { name: 'Show prefix', type: 'BOOLEAN', defaultValue: false },
          { name: 'Show suffix', type: 'BOOLEAN', defaultValue: false },
          ...swap('Prefix', 'search'),
          ...swap('Suffix', 'close')
        ],
        variants: expand(INPUT_AXES).map((variant) => ({ variant, node: inputVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'AutoComplete',
        category: 'Data Entry',
        description:
          'Ant Design Vue AutoComplete, closed. It is a searchable input with a selection panel, so it reuses the Select/Input anatomy instead of inventing parallel tokens.',
        axes: PICKER_AXES,
        properties: [{ name: 'Placeholder', type: 'TEXT', defaultValue: 'Search or select' }],
        variants: expand(PICKER_AXES).map((variant) => ({ variant, node: autocompleteVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'ColorPicker',
        category: 'Data Entry',
        description:
          'Ant Design Vue ColorPicker. The field inherits Input sizing and adds a variable-bound swatch so brand colour changes are visible immediately.',
        axes: COLOR_PICKER_AXES,
        properties: [{ name: 'Value', type: 'TEXT', defaultValue: '#1677FF' }],
        variants: expand(COLOR_PICKER_AXES).map((variant) => ({ variant, node: colorPickerVariant(variant, fontFamily) }))
      },
      {
        name: 'Mentions',
        category: 'Data Entry',
        description:
          'Ant Design Vue Mentions. It is an input-like text field whose trigger and suggestions are instance content, so the base set follows Input states and sizes.',
        axes: INPUT_AXES,
        properties: [
          { name: 'Placeholder', type: 'TEXT', defaultValue: '@name' },
          { name: 'Show prefix', type: 'BOOLEAN', defaultValue: false },
          { name: 'Show suffix', type: 'BOOLEAN', defaultValue: false },
          ...swap('Prefix', 'search'),
          ...swap('Suffix', 'close')
        ],
        variants: expand(INPUT_AXES).map((variant) => ({ variant, node: mentionsVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Card',
        category: 'Data Display',
        description: 'Ant Design Vue Card, with the bordered and size props as variants and the text as properties.',
        axes: CARD_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Card title' },
          { name: 'Body', type: 'TEXT', defaultValue: 'Card content goes here.' },
          { name: 'Show extra', type: 'BOOLEAN', defaultValue: false }
        ],
        variants: expand(CARD_AXES).map((variant) => ({ variant, node: cardVariant(variant, fontFamily) }))
      },
      {
        name: 'Tag',
        category: 'Data Display',
        description:
          'Ant Design Vue Tag. The colour presets, bordered and closable are props, so they are variant axes; the label is per-instance, so it is a component property.',
        axes: TAG_AXES,
        properties: [
          { name: 'Label', type: 'TEXT', defaultValue: 'Tag' },
          { name: 'Show icon', type: 'BOOLEAN', defaultValue: false },
          ...swap('Icon', 'success')
        ],
        variants: expand(TAG_AXES).map((variant) => ({ variant, node: tagVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Switch',
        category: 'Data Entry',
        description:
          'Ant Design Vue Switch. checked, size and disabled are props, so they are variant axes. The switch carries no per-instance content, so it declares no component properties.',
        axes: SWITCH_AXES,
        properties: [
          { name: 'Loading', type: 'BOOLEAN', defaultValue: false },
          { name: 'Label', type: 'BOOLEAN', defaultValue: false }
        ],
        variants: expand(SWITCH_AXES).map((variant) => ({ variant, node: switchVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Checkbox',
        category: 'Data Entry',
        description:
          'Ant Design Vue Checkbox. checked, indeterminate and disabled are props; the three-state Checked axis folds indeterminate in rather than adding a second boolean that could contradict it.',
        axes: CHECKBOX_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Checkbox' }],
        variants: expand(CHECKBOX_AXES).map((variant) => ({ variant, node: checkboxVariant(variant, fontFamily) }))
      },
      {
        name: 'Radio',
        category: 'Data Entry',
        description:
          'Ant Design Vue Radio. checked and disabled are props, so they are variant axes; the label is per-instance, so it is a component property.',
        axes: RADIO_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Radio' }],
        variants: expand(RADIO_AXES).map((variant) => ({ variant, node: radioVariant(variant, fontFamily) }))
      },
      {
        name: 'Modal',
        category: 'Feedback',
        description:
          'Ant Design Vue Modal. The footer holds real Button instances rather than restating the button tokens, which is what keeps it from drifting the first time Button changes. Each action is also an instance-swap, so a modal can swap Cancel for anything else.',
        axes: MODAL_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Are you sure?' },
          { name: 'Body', type: 'TEXT', defaultValue: 'This cannot be undone.' },
          { name: 'Cancel', type: 'INSTANCE_SWAP', defaultValue: modalAction('Default', false), optional: true },
          { name: 'Confirm', type: 'INSTANCE_SWAP', defaultValue: modalAction('Primary', false), optional: true }
        ],
        variants: expand(MODAL_AXES).map((variant) => ({ variant, node: modalVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Form',
        category: 'Data Entry',
        description:
          'Ant Design Vue Form, one item of it. The control is a real Input instance and also an instance swap, so a form item can wrap a Select or a Switch instead. Nothing here restates an input token.',
        axes: FORM_AXES,
        properties: [
          { name: 'Label', type: 'TEXT', defaultValue: 'Label' },
          { name: 'Help', type: 'TEXT', defaultValue: 'A hint about this field.' },
          { name: 'Control', type: 'INSTANCE_SWAP', defaultValue: formControl('Default') }
        ],
        variants: expand(FORM_AXES).map((variant) => ({ variant, node: formVariant(variant, fontFamily) }))
      },
      {
        name: 'Table',
        category: 'Data Display',
        description:
          'Ant Design Vue Table. The set models one cell; a table is assembled from instances of it. Only a column name can be sorted by, so only a header cell carries the sort control.',
        axes: TABLE_AXES,
        properties: [{ name: 'Text', type: 'TEXT', defaultValue: 'Value' }],
        variants: expand(TABLE_AXES).map((variant) => ({ variant, node: tableVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Menu',
        category: 'Navigation',
        description:
          'Ant Design Vue Menu. The set models one item; a menu is assembled from instances of it. The selected indicator is present on every row so the item keeps its width, and painted only on the one you are on.',
        axes: MENU_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Menu item' }, ...swap('Icon', 'add')],
        variants: expand(MENU_AXES).map((variant) => ({ variant, node: menuVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Dropdown',
        category: 'Navigation',
        description:
          'Ant Design Vue Dropdown, one item of it. The same item is what a Select opens onto, which is why it is a set of its own rather than something Select restates.',
        axes: DROPDOWN_AXES,
        properties: [
          { name: 'Label', type: 'TEXT', defaultValue: 'Option' },
          // Optional twice over: the item only has an icon on half its rows, and only when an
          // icon set is adopted at all.
          ...swap('Icon', 'add').map((property) => ({ ...property, optional: true }))
        ],
        variants: expand(DROPDOWN_AXES).map((variant) => ({ variant, node: dropdownVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Calendar',
        category: 'Data Display',
        description:
          'Ant Design Vue Calendar. The set models one day; a month is assembled from instances of it. Today is a ring rather than a fill, so a day can be today and the day you picked at once.',
        axes: CALENDAR_AXES,
        properties: [{ name: 'Date', type: 'TEXT', defaultValue: '13' }],
        variants: expand(CALENDAR_AXES).map((variant) => ({ variant, node: calendarVariant(variant, fontFamily) }))
      },
      {
        name: 'Carousel',
        category: 'Data Display',
        description:
          'Ant Design Vue Carousel. The set models one dot; the run of them says how many slides there are. The active dot is wider rather than a different shape, which is how antd draws it.',
        axes: CAROUSEL_AXES,
        properties: [],
        variants: expand(CAROUSEL_AXES).map((variant) => ({ variant, node: carouselVariant(variant) }))
      },
      {
        name: 'Image',
        category: 'Data Display',
        description:
          'Ant Design Vue Image. What the library can ship is the box and what stands in for a picture that has not arrived, or will not.',
        axes: IMAGE_AXES,
        properties: [],
        variants: expand(IMAGE_AXES).map((variant) => ({ variant, node: imageVariant(variant, icon) }))
      },
      {
        name: 'QRCode',
        category: 'Data Display',
        description:
          'Ant Design Vue QRCode. The code itself is generated and never drawn here — a fake one would scan to nothing — so the set ships the square it lives in and the cover that says it has gone stale.',
        axes: QRCODE_AXES,
        properties: [{ name: 'Text', type: 'TEXT', defaultValue: 'Expired — tap to refresh', optional: true }],
        variants: expand(QRCODE_AXES).map((variant) => ({ variant, node: qrcodeVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'PageHeader',
        category: 'Navigation',
        description:
          'Ant Design Vue PageHeader. The actions are real Button instances, and the way back is the same chevron a Pagination uses.',
        axes: PAGE_HEADER_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Page title' },
          { name: 'Subtitle', type: 'TEXT', defaultValue: 'What this page is about', optional: true },
          { name: 'Action', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Primary', Danger: 'False', Size: 'Middle', Disabled: 'False' }) }
        ],
        variants: expand(PAGE_HEADER_AXES).map((variant) => ({
          variant,
          node: pageHeaderVariant(variant, fontFamily, icon)
        }))
      },
      {
        name: 'Tour',
        category: 'Data Display',
        description:
          'Ant Design Vue Tour. There is nowhere to go back to from the first stop, so that row carries no Previous — which is why the step is an axis rather than a label.',
        axes: TOUR_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'This is the thing' },
          { name: 'Body', type: 'TEXT', defaultValue: 'And this is what it does.' },
          { name: 'Step', type: 'TEXT', defaultValue: '1 of 3' },
          { name: 'Next', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Primary', Danger: 'False', Size: 'Small', Disabled: 'False' }) },
          { name: 'Previous', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Default', Danger: 'False', Size: 'Small', Disabled: 'False' }), optional: true }
        ],
        variants: expand(TOUR_AXES).map((variant) => ({ variant, node: tourVariant(variant, fontFamily) }))
      },
      {
        name: 'Transfer',
        category: 'Data Entry',
        description:
          'Ant Design Vue Transfer. Two panels with real Buttons between them, at the disabled state the whole control is in.',
        axes: TRANSFER_AXES,
        properties: [],
        variants: expand(TRANSFER_AXES).map((variant) => ({ variant, node: transferVariant(variant, fontFamily) }))
      },
      {
        name: 'Cascader',
        category: 'Data Entry',
        description:
          'Ant Design Vue Cascader, closed. A Select by another name: the field is an Input wearing a chevron, and what differs is the panel it opens, which is a tree of Dropdown items.',
        axes: PICKER_AXES,
        properties: [{ name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' }],
        variants: expand(PICKER_AXES).map((variant) => ({
          variant,
          node: pickerVariant(variant, fontFamily, icon, 'cascader', 'chevron-down')
        }))
      },
      {
        name: 'TreeSelect',
        category: 'Data Entry',
        description:
          'Ant Design Vue TreeSelect, closed. The same field again; the panel it opens is a Tree rather than a flat list.',
        axes: PICKER_AXES,
        properties: [{ name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' }],
        variants: expand(PICKER_AXES).map((variant) => ({
          variant,
          node: pickerVariant(variant, fontFamily, icon, 'tree-select', 'chevron-down')
        }))
      },
      {
        name: 'Tree',
        category: 'Data Display',
        description:
          'Ant Design Vue Tree. The set models one node; a tree is assembled from instances, indented by tree/base/indent. The tick is a real Checkbox instance, and a leaf keeps the chevron box and loses the chevron so every node lines up.',
        axes: TREE_AXES,
        properties: [
          { name: 'Label', type: 'TEXT', defaultValue: 'Node' },
          { name: 'Checkbox', type: 'INSTANCE_SWAP', defaultValue: variantRef('Checkbox', CHECKBOX_AXES, { Checked: 'False', Disabled: 'False' }) }
        ],
        variants: expand(TREE_AXES).map((variant) => ({ variant, node: treeVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Anchor',
        category: 'Navigation',
        description:
          'Ant Design Vue Anchor. The set models one link; a rail is assembled from instances of it. The rail runs the whole way and only changes colour, so the links never shift sideways as you scroll past them.',
        axes: ANCHOR_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Section' }],
        variants: expand(ANCHOR_AXES).map((variant) => ({ variant, node: anchorVariant(variant, fontFamily) }))
      },
      {
        name: 'Typography',
        category: 'General',
        description:
          'Ant Design Vue Typography. Size and leading come from the text styles, which every text node already uses; what this set carries is what the text means — secondary, success, danger, a link.',
        axes: TYPOGRAPHY_AXES,
        properties: [{ name: 'Text', type: 'TEXT', defaultValue: 'Text' }],
        variants: expand(TYPOGRAPHY_AXES).map((variant) => ({ variant, node: typographyVariant(variant, fontFamily) }))
      },
      {
        name: 'FloatButton',
        category: 'General',
        description:
          'Ant Design Vue FloatButton. A button that floats over the page rather than sitting in it, which is why it carries its own elevation and not the button tokens.',
        axes: FLOAT_BUTTON_AXES,
        properties: [...swap('Icon', 'add')],
        variants: expand(FLOAT_BUTTON_AXES).map((variant) => ({ variant, node: floatButtonVariant(variant, icon) }))
      },
      {
        name: 'DatePicker',
        category: 'Data Entry',
        description:
          'Ant Design Vue DatePicker, closed. The field is an Input wearing a calendar, so it inherits every input token rather than restating them. The panel it opens is a calendar, which is its own component.',
        axes: PICKER_AXES,
        properties: [{ name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' }],
        variants: expand(PICKER_AXES).map((variant) => ({
          variant,
          node: pickerVariant(variant, fontFamily, icon, 'date-picker', 'calendar')
        }))
      },
      {
        name: 'TimePicker',
        category: 'Data Entry',
        description:
          'Ant Design Vue TimePicker, closed. The same field as a DatePicker wearing a clock instead of a calendar.',
        axes: PICKER_AXES,
        properties: [{ name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' }],
        variants: expand(PICKER_AXES).map((variant) => ({
          variant,
          node: pickerVariant(variant, fontFamily, icon, 'time-picker', 'clock')
        }))
      },
      {
        name: 'Upload',
        category: 'Data Entry',
        description:
          'Ant Design Vue Upload. Two ways in, as antd has it: a real Button instance with a file line under it, or an area you drop onto with the dashed edge that says so.',
        axes: UPLOAD_AXES,
        properties: [
          { name: 'File', type: 'TEXT', defaultValue: 'report.pdf' },
          { name: 'Trigger', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Default', Danger: 'False', Size: 'Middle', Disabled: 'False' }), optional: true }
        ],
        variants: expand(UPLOAD_AXES).map((variant) => ({ variant, node: uploadVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Rate',
        category: 'Data Entry',
        description:
          'Ant Design Vue Rate. The set models one star; a rating is assembled from instances of it, which is also how a half star is drawn.',
        axes: RATE_AXES,
        properties: [],
        variants: expand(RATE_AXES).map((variant) => ({ variant, node: rateVariant(variant, icon) }))
      },
      {
        name: 'Descriptions',
        category: 'Data Display',
        description:
          'Ant Design Vue Descriptions. The set models one label-and-value pair. A bordered pair fills its label cell and pads both halves; an unbordered one is two lines of text with a gap.',
        axes: DESCRIPTIONS_AXES,
        properties: [
          { name: 'Label', type: 'TEXT', defaultValue: 'Label' },
          { name: 'Value', type: 'TEXT', defaultValue: 'Value' }
        ],
        variants: expand(DESCRIPTIONS_AXES).map((variant) => ({
          variant,
          node: descriptionsVariant(variant, fontFamily)
        }))
      },
      {
        name: 'Popover',
        category: 'Data Display',
        description:
          'Ant Design Vue Popover. A Tooltip with room for a title, which is why it sits on a raised surface rather than the inverted one a tooltip uses.',
        axes: POPOVER_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Title', optional: true },
          { name: 'Body', type: 'TEXT', defaultValue: 'Some more about it.' }
        ],
        variants: expand(POPOVER_AXES).map((variant) => ({ variant, node: popoverVariant(variant, fontFamily) }))
      },
      {
        name: 'Drawer',
        category: 'Feedback',
        description:
          'Ant Design Vue Drawer. placement decides which way the footer actions sit, and the footer holds real Button instances. A drawer has no corner radius: it is flush with the edge it came in from.',
        axes: DRAWER_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Details' },
          { name: 'Body', type: 'TEXT', defaultValue: 'Whatever the drawer is showing.' },
          { name: 'Cancel', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Default', Danger: 'False', Size: 'Middle', Disabled: 'False' }), optional: true },
          { name: 'Submit', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Primary', Danger: 'False', Size: 'Middle', Disabled: 'False' }), optional: true }
        ],
        variants: expand(DRAWER_AXES).map((variant) => ({ variant, node: drawerVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Popconfirm',
        category: 'Feedback',
        description:
          'Ant Design Vue Popconfirm. A question with two small Button instances under it — small, because a popconfirm is a footnote rather than a dialogue.',
        axes: POPCONFIRM_AXES,
        properties: [
          { name: 'Text', type: 'TEXT', defaultValue: 'Delete this?' },
          { name: 'Cancel', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Default', Danger: 'False', Size: 'Small', Disabled: 'False' }) },
          { name: 'Confirm', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Primary', Danger: 'False', Size: 'Small', Disabled: 'False' }) }
        ],
        variants: expand(POPCONFIRM_AXES).map((variant) => ({ variant, node: popconfirmVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Select',
        category: 'Data Entry',
        description:
          'Ant Design Vue Select, closed. The field is an Input wearing a chevron, so it inherits every input token rather than restating them. The open panel is assembled from Dropdown items.',
        axes: SELECT_AXES,
        properties: [{ name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' }],
        variants: expand(SELECT_AXES).map((variant) => ({ variant, node: selectVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Pagination',
        category: 'Navigation',
        description:
          'Ant Design Vue Pagination. The set models one item; a pager is assembled from instances of it. An ellipsis is a gap in the run of pages rather than a place you can go, so it wears no border.',
        axes: PAGINATION_AXES,
        properties: [{ name: 'Number', type: 'TEXT', defaultValue: '1', optional: true }],
        variants: expand(PAGINATION_AXES).map((variant) => ({
          variant,
          node: paginationVariant(variant, fontFamily, icon)
        }))
      },
      {
        name: 'Empty',
        category: 'Data Display',
        description:
          'Ant Design Vue Empty. Whether a description shows is the prop; the illustration is an instance of the icon set the system adopted rather than a bitmap nobody can recolour.',
        axes: EMPTY_AXES,
        properties: [{ name: 'Description', type: 'TEXT', defaultValue: 'No data', optional: true }],
        variants: expand(EMPTY_AXES).map((variant) => ({ variant, node: emptyVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Result',
        category: 'Feedback',
        description:
          'Ant Design Vue Result. status is the prop, and it picks both the icon and its colour. The 404, 403 and 500 statuses antd also offers are illustrations rather than icons, so they are left out rather than faked.',
        axes: RESULT_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Something finished' },
          { name: 'Subtitle', type: 'TEXT', defaultValue: 'And here is what happens next.', optional: true }
        ],
        variants: expand(RESULT_AXES).map((variant) => ({ variant, node: resultVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Statistic',
        category: 'Data Display',
        description:
          'Ant Design Vue Statistic. The trend axis is not an antd prop but a composition antd documents: a value with an arrow and a colour that says which way it went.',
        axes: STATISTIC_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Active users' },
          { name: 'Value', type: 'TEXT', defaultValue: '11.28%' }
        ],
        variants: expand(STATISTIC_AXES).map((variant) => ({
          variant,
          node: statisticVariant(variant, fontFamily, icon)
        }))
      },
      {
        name: 'Message',
        category: 'Feedback',
        description:
          'Ant Design Vue message. type is the prop; loading borrows the info colour and the spinner, because it is news rather than a verdict.',
        axes: MESSAGE_AXES,
        properties: [{ name: 'Text', type: 'TEXT', defaultValue: 'Saved' }],
        variants: expand(MESSAGE_AXES).map((variant) => ({ variant, node: messageVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Notification',
        category: 'Feedback',
        description:
          'Ant Design Vue notification. A message with room for a title, a body and a way out. It reuses the message icon colours rather than restating them, because they say the same thing.',
        axes: NOTIFICATION_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Notification' },
          { name: 'Body', type: 'TEXT', defaultValue: 'What happened, in a sentence.' }
        ],
        variants: expand(NOTIFICATION_AXES).map((variant) => ({
          variant,
          node: notificationVariant(variant, fontFamily, icon)
        }))
      },
      {
        name: 'Skeleton',
        category: 'Feedback',
        description:
          'Ant Design Vue Skeleton. The set models one block; a loading layout is assembled from instances. An avatar block is square by side, the others by height — the shape is what decides which dimension the token drives.',
        axes: SKELETON_AXES,
        properties: [],
        variants: expand(SKELETON_AXES).map((variant) => ({ variant, node: skeletonVariant(variant) }))
      },
      {
        name: 'Slider',
        category: 'Data Entry',
        description:
          'Ant Design Vue Slider. disabled is the prop; where the handle sits is a width, which is the one thing here no token can describe, so it is a literal the designer drags.',
        axes: SLIDER_AXES,
        properties: [],
        variants: expand(SLIDER_AXES).map((variant) => ({ variant, node: sliderVariant(variant) }))
      },
      {
        name: 'Steps',
        category: 'Navigation',
        description:
          'Ant Design Vue Steps. The set models one step; a stepper is assembled from instances of it. A finished step shows a tick and a failed one a cross, so both take an icon rather than a number.',
        axes: STEPS_AXES,
        properties: [{ name: 'Title', type: 'TEXT', defaultValue: 'Step' }],
        variants: expand(STEPS_AXES).map((variant) => ({ variant, node: stepsVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Timeline',
        category: 'Data Display',
        description:
          'Ant Design Vue Timeline. The set models one entry; a timeline is assembled from instances of it. The line runs from an entry to the next, so the last entry has none.',
        axes: TIMELINE_AXES,
        properties: [
          { name: 'Text', type: 'TEXT', defaultValue: 'Something happened' },
          { name: 'Meta', type: 'TEXT', defaultValue: '2026-09-13' }
        ],
        variants: expand(TIMELINE_AXES).map((variant) => ({ variant, node: timelineVariant(variant, fontFamily) }))
      },
      {
        name: 'Collapse',
        category: 'Data Display',
        description:
          'Ant Design Vue Collapse. expanded and disabled are props. A collapsed panel has no body node at all, so the content property is attached only to the rows that show one.',
        axes: COLLAPSE_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'Panel' },
          { name: 'Content', type: 'TEXT', defaultValue: 'Panel content.', optional: true }
        ],
        variants: expand(COLLAPSE_AXES).map((variant) => ({ variant, node: collapseVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Segmented',
        category: 'Data Display',
        description:
          'Ant Design Vue Segmented. The set models one segment; a control is assembled from instances of it.',
        axes: SEGMENTED_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Segment' }],
        variants: expand(SEGMENTED_AXES).map((variant) => ({ variant, node: segmentedVariant(variant, fontFamily) }))
      },
      {
        name: 'InputNumber',
        category: 'Data Entry',
        description:
          'Ant Design Vue InputNumber. The field is an Input with a stepper welded to its right edge, so it inherits every input token rather than restating them under a second name.',
        axes: INPUT_NUMBER_AXES,
        properties: [{ name: 'Placeholder', type: 'TEXT', defaultValue: 'Please enter' }],
        variants: expand(INPUT_NUMBER_AXES).map((variant) => ({
          variant,
          node: inputNumberVariant(variant, fontFamily, icon)
        }))
      },
      {
        name: 'Breadcrumb',
        category: 'Navigation',
        description:
          'Ant Design Vue Breadcrumb. The set models one crumb; a trail is assembled from instances of it. The current crumb carries no separator, because nothing follows it.',
        axes: BREADCRUMB_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Section' }],
        variants: expand(BREADCRUMB_AXES).map((variant) => ({
          variant,
          node: breadcrumbVariant(variant, fontFamily, icon)
        }))
      },
      {
        name: 'Tabs',
        category: 'Data Display',
        description:
          'Ant Design Vue Tabs. The set models one tab; a tab bar is assembled from instances of it. The indicator is present on every row so the tab keeps its height, and painted only on the selected one.',
        axes: TABS_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Tab' }],
        variants: expand(TABS_AXES).map((variant) => ({ variant, node: tabsVariant(variant, fontFamily) }))
      },
      {
        name: 'Tooltip',
        category: 'Data Display',
        description:
          'Ant Design Vue Tooltip. placement is a prop, and it is what decides which side the arrow sits on: a tooltip placed above its target points down.',
        axes: TOOLTIP_AXES,
        properties: [{ name: 'Text', type: 'TEXT', defaultValue: 'Tooltip' }],
        variants: expand(TOOLTIP_AXES).map((variant) => ({ variant, node: tooltipVariant(variant, fontFamily) }))
      },
      {
        name: 'Spin',
        category: 'Feedback',
        description:
          'Ant Design Vue Spin. size and whether a tip shows are props; the spinner itself is an instance of the icon set the system adopted.',
        axes: SPIN_AXES,
        properties: [{ name: 'Tip', type: 'TEXT', defaultValue: 'Loading', optional: true }],
        variants: expand(SPIN_AXES).map((variant) => ({ variant, node: spinVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Avatar',
        category: 'Data Display',
        description:
          'Ant Design Vue Avatar. size and shape are props, so they are variant axes; the initial is per-instance. An image avatar is the same component with the initial replaced by a fill.',
        axes: AVATAR_AXES,
        properties: [{ name: 'Initial', type: 'TEXT', defaultValue: 'A' }],
        variants: expand(AVATAR_AXES).map((variant) => ({ variant, node: avatarVariant(variant, fontFamily) }))
      },
      {
        name: 'List',
        category: 'Data Display',
        description:
          'Ant Design Vue List. The set models one row; a list is assembled from instances of it. The avatar is a real Avatar instance rather than a circle drawn here again.',
        axes: LIST_AXES,
        properties: [
          { name: 'Title', type: 'TEXT', defaultValue: 'List item' },
          { name: 'Description', type: 'TEXT', defaultValue: 'A line about it.', optional: true },
          { name: 'Avatar', type: 'INSTANCE_SWAP', defaultValue: variantRef('Avatar', AVATAR_AXES, { Size: 'Default', Shape: 'Circle' }), optional: true }
        ],
        variants: expand(LIST_AXES).map((variant) => ({ variant, node: listVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Comment',
        category: 'Data Display',
        description:
          'Ant Design Vue Comment. The avatar is a real Avatar instance, and a comment sits on the page rather than in a box — the surface token is there so a threaded view can tint it.',
        axes: COMMENT_AXES,
        properties: [
          { name: 'Author', type: 'TEXT', defaultValue: 'Someone' },
          { name: 'Meta', type: 'TEXT', defaultValue: '2 hours ago' },
          { name: 'Body', type: 'TEXT', defaultValue: 'What they said about it.' },
          { name: 'Actions', type: 'TEXT', defaultValue: 'Reply', optional: true },
          { name: 'Avatar', type: 'INSTANCE_SWAP', defaultValue: variantRef('Avatar', AVATAR_AXES, { Size: 'Default', Shape: 'Circle' }) }
        ],
        variants: expand(COMMENT_AXES).map((variant) => ({ variant, node: commentVariant(variant, fontFamily) }))
      },
      {
        name: 'Badge',
        category: 'Data Display',
        description:
          'Ant Design Vue Badge. status and dot are props, so they are variant axes; the count is per-instance. A dot variant carries no count node, so it declares no count property.',
        axes: BADGE_AXES,
        properties: [{ name: 'Count', type: 'TEXT', defaultValue: '8', optional: true }],
        variants: expand(BADGE_AXES).map((variant) => ({ variant, node: badgeVariant(variant, fontFamily) }))
      },
      {
        name: 'Divider',
        category: 'Layout',
        description:
          'Ant Design Vue Divider. type and whether it carries a label are props. A vertical divider has no label in antd, so those rows are a plain rule — the label property is attached only where it exists.',
        axes: DIVIDER_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Section', optional: true }],
        variants: expand(DIVIDER_AXES).map((variant) => ({ variant, node: dividerVariant(variant, fontFamily) }))
      },
      {
        name: 'Flex',
        category: 'Layout',
        description:
          'Ant Design Vue Flex. Direction, alignment and distribution are layout props, so they become variants over the same token-bound container.',
        axes: FLEX_AXES,
        properties: [],
        variants: expand(FLEX_AXES).map((variant) => ({ variant, node: flexVariant(variant, fontFamily) }))
      },
      {
        name: 'Grid',
        category: 'Layout',
        description:
          'Ant Design Vue Grid. The set models a row preview with column count and gutter variants; production layouts are assembled from instances.',
        axes: GRID_AXES,
        properties: [],
        variants: expand(GRID_AXES).map((variant) => ({ variant, node: gridVariant(variant, fontFamily) }))
      },
      {
        name: 'Layout',
        category: 'Layout',
        description:
          'Ant Design Vue Layout. Header, Sider, Content and Footer are the regions designers combine into application shells.',
        axes: LAYOUT_AXES,
        properties: [{ name: 'Region', type: 'TEXT', defaultValue: 'Content' }],
        variants: expand(LAYOUT_AXES).map((variant) => ({ variant, node: layoutVariant(variant, fontFamily) }))
      },
      {
        name: 'Space',
        category: 'Layout',
        description:
          'Ant Design Vue Space. Direction and size are the props that determine how a run of child instances breathes.',
        axes: SPACE_AXES,
        properties: [],
        variants: expand(SPACE_AXES).map((variant) => ({ variant, node: spaceVariant(variant, fontFamily) }))
      },
      {
        name: 'Splitter',
        category: 'Layout',
        description:
          'Ant Design Vue Splitter. The component previews the two-pane composition and its drag handle in horizontal or vertical orientation.',
        axes: SPLITTER_AXES,
        properties: [],
        variants: expand(SPLITTER_AXES).map((variant) => ({ variant, node: splitterVariant(variant) }))
      },
      {
        name: 'Progress',
        category: 'Feedback',
        description:
          'Ant Design Vue Progress, line type. status and showInfo are props; percent is the one thing here no token can describe, so the filled width is a literal the designer overrides.',
        axes: PROGRESS_AXES,
        properties: [{ name: 'Info', type: 'TEXT', defaultValue: '40%', optional: true }],
        variants: expand(PROGRESS_AXES).map((variant) => ({ variant, node: progressVariant(variant, fontFamily) }))
      },
      {
        name: 'Alert',
        category: 'Feedback',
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
          },
          { name: 'Show icon', type: 'BOOLEAN', defaultValue: true },
          { name: 'Show action', type: 'BOOLEAN', defaultValue: false },
          { name: 'Action', type: 'INSTANCE_SWAP', defaultValue: variantRef('Button', BUTTON_AXES, { Type: 'Text', Danger: 'False', Size: 'Small', Disabled: 'False' }) }
        ],
        variants: expand(ALERT_AXES).map((variant) => ({ variant, node: alertVariant(variant, fontFamily, icon) }))
      },
      {
        name: 'Watermark',
        category: 'Feedback',
        description:
          'Ant Design Vue Watermark. The mark text is an instance property; the blocked axis covers the heavier compliance state without baking colour into the component.',
        axes: WATERMARK_AXES,
        properties: [{ name: 'Text', type: 'TEXT', defaultValue: 'HERTLS' }],
        variants: expand(WATERMARK_AXES).map((variant) => ({ variant, node: watermarkVariant(variant, fontFamily) }))
      },
      {
        name: 'Affix',
        category: 'Other',
        description:
          'Ant Design Vue Affix. It is a positioning service around content, so the set represents the pinned container and its top/bottom offset mode.',
        axes: AFFIX_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Affixed content' }],
        variants: expand(AFFIX_AXES).map((variant) => ({ variant, node: utilityVariant('Affix', 'affix', variant.Offset, fontFamily) }))
      },
      {
        name: 'App',
        category: 'Other',
        description:
          'Ant Design Vue App. It provides the context host for message, modal and notification APIs; the variants distinguish file-wide and local scopes.',
        axes: APP_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'App provider' }],
        variants: expand(APP_AXES).map((variant) => ({ variant, node: utilityVariant('App', 'app', variant.Scope, fontFamily) }))
      },
      {
        name: 'ConfigProvider',
        category: 'Other',
        description:
          'Ant Design Vue ConfigProvider. Theme mode is surfaced as variants because designers use it to test how tokens flow through a subtree.',
        axes: CONFIG_PROVIDER_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Theme provider' }],
        variants: expand(CONFIG_PROVIDER_AXES).map((variant) => ({
          variant,
          node: utilityVariant('ConfigProvider', 'config-provider', variant.Theme, fontFamily)
        }))
      },
      {
        name: 'Util',
        category: 'Other',
        description:
          'Ant Design Vue Util. The documented helper APIs are represented as service cards so teams can include them in design-system maps.',
        axes: UTIL_AXES,
        properties: [{ name: 'Label', type: 'TEXT', defaultValue: 'Utility API' }],
        variants: expand(UTIL_AXES).map((variant) => ({ variant, node: utilityVariant('Util', 'util', variant.API, fontFamily) }))
      }
    ])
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
    if (node.elevation) names.add(node.elevation);
    for (const child of node.children ?? []) walk(child);
  };
  for (const set of spec.sets) for (const variant of set.variants) walk(variant.node);
  return [...names].sort();
}
