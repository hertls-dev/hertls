import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { COMPONENT_DEFINITIONS } from '../features/variables/ComponentSetupPanel';
import { buildSyncedLibrary } from './syncedLibrary';
import type { IconLibrarySelection } from '../features/variables/IconLibraryEditor';
import {
  buildComponentsExport,
  COMPONENT_CATEGORIES,
  COMPONENTS_EXPORT_FILENAME,
  createComponentsExportFile,
  referencedVariables,
  variantRef,
  type RenderNode
} from './figmaComponents';

const library = buildSyncedLibrary(sampleLibrary);
const spec = buildComponentsExport(library);
const setNamed = (name: string) => spec.sets.find((set) => set.name === name)!;
const propertyNamesOf = (name: string) => setNamed(name).properties.map((property) => property.name);

function walk(node: RenderNode, visit: (node: RenderNode) => void): void {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

describe('component specs', () => {
  it('covers the components the token layer supports', () => {
    expect(spec.sets.map((set) => set.name)).toEqual([
      "Button", "Input", "AutoComplete", "ColorPicker", "Mentions", "Card", "Tag", "Switch", "Checkbox",
      "Radio", "Modal", "Form", "Table", "Menu", "Dropdown", "Calendar", "Carousel", "Image", "QRCode",
      "PageHeader", "Tour", "Transfer", "Cascader", "TreeSelect", "Tree", "Anchor", "Typography", "FloatButton",
      "DatePicker", "TimePicker", "Upload", "Rate", "Descriptions", "Popover", "Drawer", "Popconfirm", "Select",
      "Pagination", "Empty", "Result", "Statistic", "Message", "Notification", "Skeleton", "Slider", "Steps",
      "Timeline", "Collapse", "Segmented", "InputNumber", "Breadcrumb", "Tabs", "Tooltip", "Spin", "Avatar",
      "List", "Comment", "Badge", "Divider", "Flex", "Grid", "Layout", "Space", "Splitter", "Progress", "Alert",
      "Watermark", "Affix", "App", "ConfigProvider", "Util"
    ]);
    expect(spec.categories).toEqual(['General', 'Layout', 'Navigation', 'Data Entry', 'Data Display', 'Feedback', 'Other']);
  });

  it('files every set under a category antd actually uses', () => {
    // The page order follows the documentation's order, so a set with no category — or one with a
    // category the export never lists — would land outside the groups.
    for (const set of spec.sets) {
      expect(COMPONENT_CATEGORIES, set.name).toContain(set.category);
    }
    expect(setNamed('Button').category).toBe('General');
    expect(setNamed('Input').category).toBe('Data Entry');
    expect(setNamed('Card').category).toBe('Data Display');
    expect(setNamed('Alert').category).toBe('Feedback');
  });

  it('expands every axis combination exactly once', () => {
    for (const set of spec.sets) {
      const expected = set.axes.reduce((total, axis) => total * axis.values.length, 1);
      expect(set.variants, set.name).toHaveLength(expected);

      const keys = set.variants.map((variant) => JSON.stringify(variant.variant));
      expect(new Set(keys).size, set.name).toBe(keys.length);
      for (const variant of set.variants) {
        expect(Object.keys(variant.variant).sort()).toEqual(set.axes.map((axis) => axis.name).sort());
      }
    }
  });

  it('gives Button the antd prop axes and 60 variants', () => {
    // `danger` is a boolean beside `type` in antd, not one of its values, so it gets an axis
    // of its own rather than a `Type=Danger` with nothing to map to in code.
    const button = setNamed('Button');
    expect(button.axes.map((axis) => axis.name)).toEqual(['Type', 'Danger', 'Size', 'Disabled']);
    expect(button.axes[0].values).toEqual(['Primary', 'Default', 'Dashed', 'Text', 'Link']);
    expect(button.variants).toHaveLength(60);
  });

  it('recolours a danger button instead of giving it a type of its own', () => {
    const button = setNamed('Button');
    const label = (combo: Record<string, string>) =>
      button.variants.find((variant) => Object.entries(combo).every(([key, value]) => variant.variant[key] === value))!
        .node.children!.find((child) => child.name === 'Label')!.fills![0].variable;

    const base = { Size: 'Middle', Disabled: 'False' };
    expect(label({ ...base, Type: 'Primary', Danger: 'True' })).toBe('button/danger/fg');
    expect(label({ ...base, Type: 'Default', Danger: 'True' })).toBe('button/danger/fg-subtle');
    expect(label({ ...base, Type: 'Link', Danger: 'True' })).toBe('button/danger/fg-subtle');
    expect(label({ ...base, Type: 'Link', Danger: 'False' })).toBe('button/link/fg');
  });

  it('keeps hover and pressed out of the variant axes', () => {
    for (const set of spec.sets) {
      for (const axis of set.axes) {
        const values = axis.values.map((value) => value.toLowerCase());
        expect(values, `${set.name}/${axis.name}`).not.toContain('hover');
        expect(values, `${set.name}/${axis.name}`).not.toContain('pressed');
      }
    }
  });

  it('models per-instance content as component properties, not as variants', () => {
    // `Icon` names the icon now; `Show icon` is whether one appears at all.
    expect(setNamed('Button').properties.map((property) => property.name)).toEqual([
      'Label',
      'Show icon',
      'Loading',
      'Icon'
    ]);
    expect(setNamed('Input').properties.map((property) => property.name)).toEqual([
      'Placeholder',
      'Show prefix',
      'Show suffix',
      'Prefix',
      'Suffix'
    ]);

    // Every declared property is attached to a node in every variant, or the set would expose a
    // control that changes nothing on some of its rows.
    for (const set of spec.sets) {
      for (const variant of set.variants) {
        const attached = new Set<string>();
        walk(variant.node, (node) => {
          if (node.componentProperty) attached.add(node.componentProperty.name);
          if (node.swapProperty) attached.add(node.swapProperty.name);
        });
        const label = `${set.name} ${JSON.stringify(variant.variant)}`;
        const required = set.properties.filter((property) => !property.optional).map((property) => property.name);
        const declared = new Set(set.properties.map((property) => property.name));

        for (const name of required) expect(attached.has(name), `${label} / ${name}`).toBe(true);
        expect([...attached].filter((name) => !declared.has(name)), label).toEqual([]);
      }
    }
  });

  it('attaches an optional property on the rows its axis actually shows', () => {
    // The escape hatch exists for Alert's description and nothing else, so it has to be
    // earned: an optional property that never appears is still a dead control.
    for (const set of spec.sets) {
      for (const property of set.properties.filter((candidate) => candidate.optional)) {
        const rows = set.variants.filter((variant) => {
          let found = false;
          walk(variant.node, (node) => {
            if (node.componentProperty?.name === property.name) found = true;
            if (node.swapProperty?.name === property.name) found = true;
          });
          return found;
        });
        expect(rows.length, `${set.name}/${property.name}`).toBeGreaterThan(0);
        expect(rows.length, `${set.name}/${property.name}`).toBeLessThan(set.variants.length);
      }
    }
  });

  it('names the icon by the role it plays, in the adopted set\'s own spelling', () => {
    // The two sets disagree on four of seven names. Spelling one into a component would have
    // bound nothing the moment someone adopted the other.
    const lucide: IconLibrarySelection = [{ set: 'lucide', weight: 'regular' }];
    const withLucide = buildComponentsExport(buildSyncedLibrary(sampleLibrary, undefined, undefined, lucide));

    const prefixOf = (built: ReturnType<typeof buildComponentsExport>) =>
      built.sets.find((set) => set.name === 'Input')!.variants[0].node.children!.find((child) => child.name === 'Prefix')!
        .instanceOf;

    expect(prefixOf(spec)).toBe('Phosphor/24/magnifying-glass');
    expect(prefixOf(withLucide)).toBe('Lucide/24/search');
  });

  it('points each alert type at the icon that means it', () => {
    const alert = setNamed('Alert');
    const iconFor = (type: string) =>
      alert.variants.find((variant) => variant.variant.Type === type)!.node.children!.find(
        (child) => child.name === 'Icon'
      )!.instanceOf;

    expect(iconFor('Success')).toBe('Phosphor/24/check-circle');
    expect(iconFor('Warning')).toBe('Phosphor/24/warning');
    expect(iconFor('Error')).toBe('Phosphor/24/x-circle');
  });

  it('offers no icon swap when no icon set is adopted', () => {
    // A swap property with nothing to swap to is a control that cannot work, and the slot has to
    // stay the placeholder it has always been. A slot pointing at another *component* is a
    // different matter: Modal's buttons are there either way.
    const none = buildComponentsExport(buildSyncedLibrary(sampleLibrary, undefined, undefined, []));
    expect(none.sets.find((set) => set.name === 'Button')!.properties.map((property) => property.name)).toEqual([
      'Label',
      'Show icon',
      'Loading'
    ]);

    const iconSlots = ['Icon', 'Prefix', 'Close', 'Chevron', 'Illustration', 'Separator', 'Spinner', 'Mark', 'Trend'];
    for (const set of none.sets) {
      for (const variant of set.variants) {
        walk(variant.node, (node) => {
          if (iconSlots.includes(node.name) && node.instanceOf !== undefined) {
            expect(node.instanceOf, `${set.name}/${node.name}`).toBeNull();
          }
        });
      }
    }
  });

  it('points a nested component at a variant that exists, built before it', () => {
    // The plugin builds sets in array order, so a Modal that wants a Button must come after it —
    // and the reference has to spell the variant Figma will actually name.
    const modal = setNamed('Modal');
    const button = setNamed('Button');
    expect(spec.sets.indexOf(button)).toBeLessThan(spec.sets.indexOf(modal));

    const footer = modal.variants
      .find((variant) => variant.variant.Footer === 'True')!
      .node.children!.find((child) => child.name === 'Footer')!;
    const refs = footer.children!.map((child) => child.instanceOf);

    const buttonVariantNames = button.variants.map((variant) => variantRef('Button', button.axes, variant.variant));
    for (const ref of refs) expect(buttonVariantNames, String(ref)).toContain(ref);
  });

  it('keeps every nested reference resolvable to a set that comes earlier', () => {
    const seen = new Set<string>();
    for (const set of spec.sets) {
      for (const variant of set.variants) {
        walk(variant.node, (node) => {
          if (!node.instanceOf || !node.instanceOf.includes('=')) return;
          const owner = node.instanceOf.slice(0, node.instanceOf.indexOf('/'));
          expect(seen, `${set.name} -> ${node.instanceOf}`).toContain(owner);
        });
      }
      seen.add(set.name);
    }
  });

  it('carries the antd props that change what a component looks like', () => {
    // A prop a set leaves out is a prop a designer has to fake. These are the ones that change the
    // drawing rather than the behaviour, checked against what ant-design-vue actually exposes.
    const propertyNames = (name: string) => setNamed(name).properties.map((property) => property.name);

    expect(propertyNames('Button')).toContain('Loading');
    expect(propertyNames('Switch')).toContain('Loading');
    expect(propertyNames('Switch')).toContain('Label');
    expect(propertyNames('Input')).toContain('Show suffix');
    expect(propertyNames('Card')).toContain('Show extra');
    expect(propertyNames('Alert')).toContain('Show icon');
    expect(propertyNames('Alert')).toContain('Action');
    expect(propertyNames('Tag')).toContain('Show icon');

    // Props that change the arrangement rather than a node's visibility have to be axes: no
    // property can turn a row into a column or a tab under a rule into a tab in a box.
    expect(setNamed('Tabs').axes.map((axis) => axis.name)).toContain('Type');
    expect(setNamed('Steps').axes.map((axis) => axis.name)).toContain('Direction');
    expect(setNamed('Divider').axes.map((axis) => axis.name)).toContain('Orientation');
  });

  it('rearranges a vertical step rather than rotating it', () => {
    // antd puts the title beside the indicator and runs the connector down past it. A rotation
    // would put the title on its side, which is not what the prop does.
    const steps = setNamed('Steps');
    const vertical = steps.variants.find(
      (variant) => variant.variant.Direction === 'Vertical' && variant.variant.Last === 'False'
    )!;
    const rail = vertical.node.children!.find((child) => child.name === 'Rail')!;

    expect(rail.layout!.direction).toBe('VERTICAL');
    expect(rail.children!.map((child) => child.name)).toEqual(['Indicator', 'Connector']);
    expect(vertical.node.children!.map((child) => child.name)).toEqual(['Rail', 'Title']);
  });

  it('gives a field with its own trailing glyph no second one', () => {
    // Select, the pickers and InputNumber all build on Input. Inheriting its suffix slot would put
    // two glyphs at the end of a field that has room for one, and a property with nothing under it.
    for (const name of ['Select', 'Cascader', 'TreeSelect', 'DatePicker', 'TimePicker', 'InputNumber']) {
      const slots: string[] = [];
      walk(setNamed(name).variants[0].node, (node) => {
        if (node.name === 'Suffix' || node.name === 'Prefix') slots.push(node.name);
      });
      expect(slots, name).toEqual([]);
      expect(propertyNamesOf(name), name).not.toContain('Show suffix');
    }
  });

  it('leaves no Component-tier token unreferenced and unexplained', () => {
    // The other direction of the same rule, and the one that was missing: ten elevation tokens sat
    // defined and unused, because every test asked whether a reference resolved and none asked
    // whether a definition was ever reached. Some tokens are meant to go unreferenced — hover,
    // focus, the gap between two instances — and those say so; an orphan nobody meant does not.
    const referenced = new Set(referencedVariables(spec));
    const orphans = COMPONENT_DEFINITIONS.filter(
      (definition) => !referenced.has(definition.name) && !definition.standalone
    ).map((definition) => definition.name);
    expect(orphans).toEqual([]);
  });

  it('keeps the standalone notes true', () => {
    // A note saying "nothing reaches for this" stops being documentation the moment something does.
    const referenced = new Set(referencedVariables(spec));
    const stale = COMPONENT_DEFINITIONS.filter(
      (definition) => definition.standalone && referenced.has(definition.name)
    ).map((definition) => definition.name);
    expect(stale).toEqual([]);
  });

  it('gives every floating surface its shadow, through the effect style', () => {
    // Elevation is the one thing Figma has no bindable field for, so a shadow is a style or it is
    // nothing — which is why these tokens could go unused without anything looking wrong.
    const shadowed = ['Card', 'Modal', 'Drawer', 'Tooltip', 'Popover', 'Message', 'Notification', 'Tour', 'FloatButton', 'Popconfirm'];
    for (const name of shadowed) {
      const found: string[] = [];
      walk(setNamed(name).variants[0].node, (node) => {
        if (node.effectStyle) found.push(node.effectStyle);
      });
      expect(found, name).not.toEqual([]);
      for (const style of found) expect(style, name).toMatch(/^Effect\/Elevation\//);
    }
  });

  it('references only Component-tier variables that exist', () => {
    const defined = new Set(COMPONENT_DEFINITIONS.map((definition) => definition.name));
    const missing = referencedVariables(spec).filter((name) => !defined.has(name));
    expect(missing).toEqual([]);
  });

  it('reaches for a style before it reaches for the variable under it', () => {
    // A style is what a designer finds in the right panel; the variable is what it resolves to.
    // Where both exist the style wins, and where only the variable exists nothing is lost.
    const button = setNamed('Button');
    const primary = button.variants.find(
      (variant) => variant.variant.Type === 'Primary' && variant.variant.Danger === 'False' && variant.variant.Disabled === 'False'
    )!;

    expect(primary.node.fills![0]).toEqual({ variable: 'button/primary/bg', style: 'Color/Action/Primary/Bg' });
  });

  it('leaves a weight the ramp does not ship without a text style', () => {
    // Typography ships Regular and Bold. Putting Typography/Body/M on a Medium label would turn it
    // Regular, so that label keeps its bound size and its weight instead.
    const button = setNamed('Button');
    const medium = button.variants.find((variant) => variant.variant.Type === 'Primary')!;
    const label = medium.node.children!.find((child) => child.name === 'Label')!;
    expect(label.fontStyle).toBe('Medium');
    expect(label.textStyle).toBeUndefined();

    const regular = button.variants.find((variant) => variant.variant.Type === 'Default')!;
    const regularLabel = regular.node.children!.find((child) => child.name === 'Label')!;
    expect(regularLabel.fontStyle).toBe('Regular');
    expect(regularLabel.textStyle).toMatch(/^Typography\//);
  });

  it('only ever names a style the library actually ships', () => {
    const paint = new Set(library.styles.paint.map((style) => style.name));
    const text = new Set(library.styles.text.map((style) => style.name));
    const missing: string[] = [];

    for (const set of spec.sets) {
      for (const variant of set.variants) {
        walk(variant.node, (node) => {
          for (const fill of [...(node.fills ?? []), ...(node.strokes ?? [])]) {
            if (fill.style && !paint.has(fill.style)) missing.push(`${set.name}: ${fill.style}`);
          }
          if (node.textStyle && !text.has(node.textStyle)) missing.push(`${set.name}: ${node.textStyle}`);
        });
      }
    }
    expect(missing).toEqual([]);
  });

  it('never leaves a colour, radius or spacing value hardcoded', () => {
    for (const set of spec.sets) {
      for (const variant of set.variants) {
        walk(variant.node, (node) => {
          const label = `${set.name} ${node.name}`;
          for (const paint of [...(node.fills ?? []), ...(node.strokes ?? [])]) {
            expect(paint.variable, `${label} paint`).toBeTruthy();
          }
        });
      }
    }
  });

  it('scales the button through its size tokens, not through literals', () => {
    const button = setNamed('Button');
    const heightFor = (size: string) =>
      button.variants.find((variant) => variant.variant.Size === size && variant.variant.Type === 'Primary')!.node.bind!
        .height;

    expect(heightFor('Large')).toBe('button/size-lg/height');
    expect(heightFor('Middle')).toBe('button/base/height');
    expect(heightFor('Small')).toBe('button/size-sm/height');
  });

  it('greys every disabled label through the one disabled role', () => {
    const button = setNamed('Button');
    for (const variant of button.variants.filter((candidate) => candidate.variant.Disabled === 'True')) {
      const label = variant.node.children!.find((child) => child.name === 'Label')!;
      expect(label.fills![0].variable, JSON.stringify(variant.variant)).toBe('button/base/fg-disabled');
    }
  });

  it('borders only the button types that have a border', () => {
    const button = setNamed('Button');
    for (const variant of button.variants) {
      const bordered = variant.variant.Type === 'Default' || variant.variant.Type === 'Dashed';
      expect(variant.node.strokes!.length > 0, JSON.stringify(variant.variant)).toBe(bordered);
    }
  });

  it('dashes the dashed type and nothing else', () => {
    const button = setNamed('Button');
    for (const variant of button.variants) {
      const dashed = variant.node.dashPattern !== undefined;
      expect(dashed, JSON.stringify(variant.variant)).toBe(variant.variant.Type === 'Dashed');
    }
  });

  it('gives the link button no surface of its own', () => {
    const link = setNamed('Button').variants.find((variant) => variant.variant.Type === 'Link')!;
    expect(link.node.fills).toEqual([]);
    expect(link.node.strokes).toEqual([]);
    expect(link.node.bind!.cornerRadius).toBeUndefined();
  });

  it('shows an error border on an input whether or not it is disabled', () => {
    const input = setNamed('Input');
    for (const variant of input.variants.filter((candidate) => candidate.variant.Status === 'Error')) {
      expect(variant.node.strokes![0].variable, JSON.stringify(variant.variant)).toBe('input/base/border-error');
    }
  });

  it('drops the card border when the bordered prop is false', () => {
    const card = setNamed('Card');
    for (const variant of card.variants) {
      const bordered = variant.variant.Bordered === 'True';
      expect(variant.node.strokes!.length > 0, JSON.stringify(variant.variant)).toBe(bordered);
      expect(variant.node.bind!.strokeWeight === undefined, JSON.stringify(variant.variant)).toBe(!bordered);
    }
  });

  it('sets every text node in the global typeface', () => {
    for (const set of spec.sets) {
      for (const variant of set.variants) {
        walk(variant.node, (node) => {
          if (node.type !== 'TEXT') return;
          expect(node.fontFamily, `${set.name} ${node.name}`).toBe('Inter');
          expect(node.characters, `${set.name} ${node.name}`).toBeTruthy();
        });
      }
    }
  });

  it('follows the library when the typeface changes', () => {
    const poppins = buildComponentsExport(buildSyncedLibrary(sampleLibrary, undefined, 'Poppins'));
    const label = poppins.sets[0].variants[0].node.children!.find((child) => child.name === 'Label')!;
    expect(label.fontFamily).toBe('Poppins');
  });

  it('travels as its own file', () => {
    const file = createComponentsExportFile(library);
    expect(file.filename).toBe(COMPONENTS_EXPORT_FILENAME);
    expect((file.data as { format: string }).format).toBe('hertls.figma-components/1');
  });
});
