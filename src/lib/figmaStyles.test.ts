import { describe, expect, it } from 'vitest';
import { sampleLibrary } from '../domain/sampleLibrary';
import { buildSyncedLibrary } from './syncedLibrary';
import { buildStylesExport, createStylesExportFile, STYLES_EXPORT_FILENAME } from './figmaStyles';

const library = buildSyncedLibrary(sampleLibrary);

describe('figmaStyles', () => {
  it('exports every style in the library, with its name and description intact', () => {
    const exported = buildStylesExport(library);

    expect(exported.paint).toHaveLength(library.styles.paint.length);
    expect(exported.text).toHaveLength(library.styles.text.length);
    expect(exported.effect).toHaveLength(library.styles.effect.length);
    expect(exported.grid).toHaveLength(library.styles.grid.length);
    expect(exported.paint.map((style) => style.name)).toEqual(library.styles.paint.map((style) => style.name));
    expect(exported.name).toBe(library.meta.name);
  });

  it('carries every binding, because a bound paint style has no value of its own', () => {
    const exported = buildStylesExport(library);

    expect(exported.bindings).toHaveLength(library.bindings.length);
    for (const binding of exported.bindings) {
      expect(binding.collection).not.toBe('');
      expect(binding.variable).not.toBe('');
    }
    // Every binding must name a style that is actually in the file, or the plugin can only warn.
    const names = new Set([
      ...exported.paint.map((style) => `PAINT/${style.name}`),
      ...exported.text.map((style) => `TEXT/${style.name}`),
      ...exported.effect.map((style) => `EFFECT/${style.name}`),
      ...exported.grid.map((style) => `GRID/${style.name}`)
    ]);
    for (const binding of exported.bindings) {
      expect(names.has(`${binding.styleKind}/${binding.styleName}`), binding.styleName).toBe(true);
    }
  });

  it('names a variable that exists in the collection the binding points at', () => {
    const exported = buildStylesExport(library);

    for (const binding of exported.bindings) {
      const collection = library.variables.collections.find((candidate) => candidate.name === binding.collection);
      expect(collection, binding.collection).toBeDefined();
      expect(collection!.variables.some((variable) => variable.name === binding.variable), binding.variable).toBe(true);
    }
  });

  it('writes colours as hex, keeping alpha when a shadow is translucent', () => {
    const exported = buildStylesExport(library);
    const shadow = exported.effect.find((style) => style.effect.type === 'DROP_SHADOW')!;

    expect(shadow.effect.color).toMatch(/^#[0-9A-F]{6}([0-9A-F]{2})?$/);
    expect(shadow.effect.color!.length).toBe(9);
  });

  it('omits absent optional keys rather than emitting nulls', () => {
    const json = JSON.stringify(buildStylesExport(library));

    expect(json).not.toContain('null');
    // Paint styles carry no literal colour: their value is the variable they bind to.
    expect(buildStylesExport(library).paint.every((style) => style.color === undefined)).toBe(true);
  });

  it('travels as its own file, outside the DTCG token tree', () => {
    const file = createStylesExportFile(library);

    expect(file.filename).toBe(STYLES_EXPORT_FILENAME);
    expect((file.data as { format: string }).format).toBe('hertls.figma-styles/1');
  });
});
