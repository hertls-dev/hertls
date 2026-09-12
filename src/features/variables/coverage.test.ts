import { describe, expect, it } from 'vitest';
import { COMPONENT_COVERAGE_GROUPS, DIMENSION_ORDER } from './SemanticComponentCoverage';
import { SEMANTIC_COLOR_DEFINITIONS } from './SemanticSetupPanel';
import { SPACING_DEFINITIONS } from './SpacingSetupPanel';

/**
 * Component families as published on https://ant.design/components/overview-cn.
 * Update this snapshot deliberately when Ant Design ships or removes a component.
 */
const ANT_DESIGN_OVERVIEW: Record<string, string[]> = {
  general: ['Button', 'FloatButton', 'Icon', 'Typography'],
  layout: ['Divider', 'Flex', 'Grid', 'Layout', 'Masonry', 'Space', 'Splitter'],
  navigation: ['Anchor', 'Breadcrumb', 'Dropdown', 'Menu', 'Pagination', 'Steps', 'Tabs'],
  dataEntry: [
    'AutoComplete',
    'Cascader',
    'Checkbox',
    'ColorPicker',
    'DatePicker',
    'Form',
    'Input',
    'InputNumber',
    'Mentions',
    'Radio',
    'Rate',
    'Select',
    'Slider',
    'Switch',
    'TimePicker',
    'Transfer',
    'TreeSelect',
    'Upload'
  ],
  dataDisplay: [
    'Avatar',
    'Badge',
    'Calendar',
    'Card',
    'Carousel',
    'Collapse',
    'Descriptions',
    'Empty',
    'Image',
    'List',
    'Popover',
    'QRCode',
    'Segmented',
    'Statistic',
    'Table',
    'Tag',
    'Timeline',
    'Tooltip',
    'Tour',
    'Tree'
  ],
  feedback: [
    'Alert',
    'Drawer',
    'Message',
    'Modal',
    'Notification',
    'Popconfirm',
    'Progress',
    'Result',
    'Skeleton',
    'Spin',
    'Watermark'
  ],
  other: ['Affix', 'App', 'ConfigProvider', 'Util']
};

const semanticTokenNames = SEMANTIC_COLOR_DEFINITIONS.map((definition) => definition.name);
const spacingTokenNames = SPACING_DEFINITIONS.map((definition) => definition.name);

function tokensForDimensions(dimensions: readonly string[]): Set<string> {
  return new Set(
    COMPONENT_COVERAGE_GROUPS.flatMap((group) =>
      dimensions.flatMap((dimension) => group.tokens[dimension as (typeof DIMENSION_ORDER)[number]])
    )
  );
}

describe('component coverage groups', () => {
  it('covers every Ant Design component family', () => {
    expect(COMPONENT_COVERAGE_GROUPS.map((group) => group.id)).toEqual(Object.keys(ANT_DESIGN_OVERVIEW));
  });

  it.each(Object.entries(ANT_DESIGN_OVERVIEW))('lists every %s component', (id, components) => {
    const group = COMPONENT_COVERAGE_GROUPS.find((candidate) => candidate.id === id);
    expect(group?.components).toEqual(components);
  });

  it('references only semantic tokens that the Semantic panel defines', () => {
    const referenced = [...tokensForDimensions(['color', 'state'])].sort();
    const undefinedTokens = referenced.filter((token) => !semanticTokenNames.includes(token));
    expect(undefinedTokens).toEqual([]);
  });

  it('references only layout tokens that the Spacing panel defines', () => {
    const referenced = [...tokensForDimensions(['layout'])].sort();
    const undefinedTokens = referenced.filter((token) => !spacingTokenNames.includes(token));
    expect(undefinedTokens).toEqual([]);
  });

  it('leaves no semantic token unclaimed by a component family', () => {
    const referenced = tokensForDimensions(['color', 'state']);
    expect(semanticTokenNames.filter((name) => !referenced.has(name))).toEqual([]);
  });

  it('leaves no spacing token unclaimed by a component family', () => {
    const referenced = tokensForDimensions(['layout']);
    expect(spacingTokenNames.filter((name) => !referenced.has(name))).toEqual([]);
  });

  it('does not repeat a token inside one dimension', () => {
    for (const group of COMPONENT_COVERAGE_GROUPS) {
      for (const dimension of DIMENSION_ORDER) {
        const tokens = group.tokens[dimension];
        expect(new Set(tokens).size, `${group.id}/${dimension}`).toBe(tokens.length);
      }
    }
  });
});

describe('token definitions', () => {
  it('keeps semantic token names unique', () => {
    expect(new Set(semanticTokenNames).size).toBe(semanticTokenNames.length);
  });

  it('keeps spacing token names unique', () => {
    expect(new Set(spacingTokenNames).size).toBe(spacingTokenNames.length);
  });

  it('anchors every spacing default mode to a primitive of the same family', () => {
    // `size/control/md` must alias a `size/` primitive — never a radius or a font size.
    for (const definition of SPACING_DEFINITIONS) {
      const family = definition.name.split('/')[0];
      expect(definition.primitive, definition.name).toMatch(new RegExp(`^${family}/`));
    }
  });
});
