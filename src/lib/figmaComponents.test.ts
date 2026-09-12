import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { COMPONENT_DEFINITIONS } from '../features/variables/ComponentSetupPanel';
import { buildSyncedLibrary } from './syncedLibrary';
import {
  buildComponentsExport,
  COMPONENTS_EXPORT_FILENAME,
  createComponentsExportFile,
  referencedVariables,
  type RenderNode
} from './figmaComponents';

const library = buildSyncedLibrary(sampleLibrary);
const spec = buildComponentsExport(library);
const setNamed = (name: string) => spec.sets.find((set) => set.name === name)!;

function walk(node: RenderNode, visit: (node: RenderNode) => void): void {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

describe('component specs', () => {
  it('covers the three components the token layer supports', () => {
    expect(spec.sets.map((set) => set.name)).toEqual(['Button', 'Input', 'Card']);
    expect(spec.page).toBe('Components');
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

  it('gives Button the antd prop axes and 36 variants', () => {
    const button = setNamed('Button');
    expect(button.axes.map((axis) => axis.name)).toEqual(['Type', 'Size', 'Disabled']);
    expect(button.axes[0].values).toEqual(['Primary', 'Default', 'Dashed', 'Text', 'Link', 'Danger']);
    expect(button.variants).toHaveLength(36);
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
    expect(setNamed('Button').properties.map((property) => property.name)).toEqual(['Label', 'Icon']);
    expect(setNamed('Input').properties.map((property) => property.name)).toEqual(['Placeholder', 'Prefix']);

    // Every declared property is attached to a node in every variant, or the set would expose a
    // control that changes nothing on some of its rows.
    for (const set of spec.sets) {
      for (const variant of set.variants) {
        const attached = new Set<string>();
        walk(variant.node, (node) => {
          if (node.componentProperty) attached.add(node.componentProperty.name);
        });
        expect([...attached].sort(), `${set.name} ${JSON.stringify(variant.variant)}`).toEqual(
          set.properties.map((property) => property.name).sort()
        );
      }
    }
  });

  it('references only Component-tier variables that exist', () => {
    const defined = new Set(COMPONENT_DEFINITIONS.map((definition) => definition.name));
    const missing = referencedVariables(spec).filter((name) => !defined.has(name));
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
