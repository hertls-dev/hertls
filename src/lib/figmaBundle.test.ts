import { describe, expect, it } from 'vitest';
import { parseFigmaBundlePayloads } from './figmaBundle';
import { resolveColor } from './variableSpecRules';

describe('figma bundle importer', () => {
  it('turns the exported manifest and DTCG files into a previewable library', () => {
    const imported = parseFigmaBundlePayloads({
      'manifest.json': {
        name: 'Hertls import',
        collections: {
          Theme: { modes: { Light: ['theme.light.json'], Dark: ['theme.dark.json'] }, hiddenFromPublishing: false },
          Scale: { modes: { Value: ['scale.json'] }, hiddenFromPublishing: true },
          Semantic: { modes: { Default: ['semantic.default.json'], Compact: ['semantic.compact.json'], Comfortable: ['semantic.comfortable.json'] }, hiddenFromPublishing: false }
        }
      },
      'theme.light.json': {
        color: { primary: { 9: { $type: 'color', $value: '#00C895' } } }
      },
      'theme.dark.json': {
        color: { primary: { 9: { $type: 'color', $value: '#00A77C' } } }
      },
      'scale.json': {
        'font-family': { sans: { $type: 'string', $value: 'Poppins' } }
      },
      'semantic.default.json': {
        color: { action: { primary: { bg: { $type: 'color', $value: '{color.primary.9}' } } } }
      },
      'semantic.compact.json': {},
      'semantic.comfortable.json': {},
      'styles.json': { paint: [{ name: 'Color/Action/Primary/Bg' }], bindings: [{ styleKind: 'PAINT', styleName: 'Color/Action/Primary/Bg', property: 'paints[0].color', collection: 'Semantic', variable: 'color/action/primary/bg' }] },
      'components.json': { sets: [{ name: 'Button' }] },
      'icons.json': { sets: [{ id: 'phosphor' }] }
    });

    expect(imported.summary.name).toBe('Hertls import');
    expect(imported.summary.variableCount).toBe(3);
    expect(imported.summary.styleCount).toBe(1);
    expect(imported.summary.bindingCount).toBe(1);
    expect(imported.summary.componentSetCount).toBe(1);
    expect(imported.summary.iconSetCount).toBe(1);
    expect(imported.summary.primaryColor).toBe('#00C895');
    expect(imported.summary.fontFamily).toBe('Poppins');
    expect(resolveColor(imported.library, 'Semantic', 'color/action/primary/bg', 'Light')).toMatchObject({ r: 0, g: expect.closeTo(0.784, 3), b: expect.closeTo(0.584, 3) });
  });
});
