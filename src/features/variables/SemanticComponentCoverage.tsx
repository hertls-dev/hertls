import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';

type CoverageDimension = 'color' | 'state' | 'layout';

interface CoverageGroup {
  id: keyof AppCopy['variables']['semantic']['coverageGroups'];
  components: string[];
  tokens: Record<CoverageDimension, string[]>;
}

export const DIMENSION_ORDER: CoverageDimension[] = ['color', 'state', 'layout'];

export const COMPONENT_COVERAGE_GROUPS: CoverageGroup[] = [
  {
    id: 'general',
    components: ['Button', 'FloatButton', 'Icon', 'Typography'],
    tokens: {
      color: [
        'color/action/primary/bg',
        'color/action/primary/fg',
        'color/action/secondary/bg',
        'color/action/secondary/fg',
        'color/action/ghost/bg',
        'color/action/ghost/fg',
        'color/action/danger/bg',
        'color/action/danger/fg',
        'color/content/primary',
        'color/content/inverse',
        'color/content/link'
      ],
      state: [
        'color/action/primary/hover',
        'color/action/primary/pressed',
        'color/action/primary/disabled',
        'color/action/secondary/hover',
        'color/action/secondary/pressed',
        'color/action/secondary/disabled',
        'color/action/ghost/hover',
        'color/action/ghost/pressed',
        'color/action/ghost/disabled',
        'color/action/danger/hover',
        'color/action/danger/pressed',
        'color/action/danger/disabled'
      ],
      layout: [
        'space/component/padding-md',
        'space/component/gap-sm',
        'radius/component/md',
        'font-size/body/sm',
        'font-size/body/md',
        'font-size/body/lg',
        'font-size/heading/sm',
        'font-size/heading/md',
        'font-size/heading/lg',
        'font-size/display/sm',
        'font-size/display/md',
        'font-size/display/lg',
        'line-height/body/sm',
        'line-height/body/md',
        'line-height/body/lg',
        'line-height/heading/sm',
        'line-height/heading/md',
        'line-height/heading/lg',
        'line-height/display/sm',
        'line-height/display/md',
        'line-height/display/lg',
        'size/icon/sm',
        'size/icon/md',
        'size/icon/lg'
      ]
    }
  },
  {
    id: 'layout',
    components: ['Divider', 'Flex', 'Grid', 'Layout', 'Masonry', 'Space', 'Splitter'],
    tokens: {
      color: [
        'color/surface/default',
        'color/surface/raised',
        'color/surface/sunken',
        'color/border/default',
        'color/border/subtle',
        'color/border/strong'
      ],
      state: [],
      layout: [
        'space/component/gap-sm',
        'space/component/padding-md',
        'space/layout/section',
        'space/layout/page',
        'border-width/component/emphasis',
        'elevation/surface/flat'
      ]
    }
  },
  {
    id: 'navigation',
    components: ['Anchor', 'Breadcrumb', 'Dropdown', 'Menu', 'Pagination', 'Steps', 'Tabs'],
    tokens: {
      color: [
        'color/content/primary',
        'color/content/secondary',
        'color/content/link',
        'color/selection/bg',
        'color/selection/fg',
        'color/border/focus'
      ],
      state: [
        'color/action/ghost/hover',
        'color/action/ghost/pressed',
        'color/content/disabled',
        'color/border/disabled'
      ],
      layout: [
        'space/component/gap-sm',
        'space/component/padding-sm',
        'radius/component/sm',
        'border-width/component/divider',
        'opacity/state/hover',
        'opacity/state/pressed'
      ]
    }
  },
  {
    id: 'dataEntry',
    components: [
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
    tokens: {
      color: [
        'color/input/bg',
        'color/input/fg',
        'color/input/border',
        'color/input/placeholder',
        'color/input/error',
        'color/content/placeholder',
        'color/action/primary/bg',
        'color/action/primary/fg'
      ],
      state: [
        'color/input/focus',
        'color/input/disabled-bg',
        'color/input/disabled-fg',
        'color/content/disabled',
        'color/border/disabled',
        'color/border/focus'
      ],
      layout: [
        'space/component/padding-md',
        'space/component/gap-xs',
        'radius/component/md',
        'size/control/sm',
        'size/control/md',
        'size/control/lg',
        // A switch is the one data-entry control sized by its own track geometry rather than
        // by a control height.
        'size/toggle/track-md',
        'size/toggle/track-sm',
        'size/toggle/height-md',
        'size/toggle/height-sm',
        'size/toggle/thumb-md',
        'size/toggle/thumb-sm',
        'size/toggle/inset',
        'border-width/component/default',
        'border-width/component/focus',
        'opacity/state/disabled'
      ]
    }
  },
  {
    id: 'dataDisplay',
    components: [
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
    tokens: {
      color: [
        'color/surface/default',
        'color/surface/raised',
        'color/surface/brand',
        'color/border/default',
        'color/border/subtle',
        'color/status/neutral/bg',
        'color/status/neutral/fg',
        'color/status/neutral/border',
        'color/content/primary',
        'color/content/secondary',
        'color/surface/accent',
        'color/content/accent',
        'color/border/accent',
        'color/chart/series-1',
        'color/chart/series-2',
        'color/chart/series-3',
        'color/chart/series-4',
        'color/chart/series-5',
        'color/chart/series-6',
        'color/chart/series-7',
        'color/chart/series-8',
        'color/shadow/raised',
        'color/shadow/sticky',
        'color/shadow/hairline'
      ],
      state: ['color/selection/bg', 'color/selection/fg', 'color/action/ghost/hover'],
      layout: [
        'space/component/padding-xs',
        'space/component/padding-md',
        'space/component/gap-md',
        'radius/component/lg',
        'radius/component/pill',
        'elevation/surface/raised',
        'elevation/surface/sticky',
        'blur/elevation/raised',
        'blur/elevation/sticky'
      ]
    }
  },
  {
    id: 'feedback',
    components: [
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
    tokens: {
      color: [
        'color/surface/overlay',
        'color/surface/raised',
        'color/surface/danger',
        'color/status/success/bg',
        'color/status/success/fg',
        'color/status/success/border',
        'color/status/warning/bg',
        'color/status/warning/fg',
        'color/status/warning/border',
        'color/status/danger/bg',
        'color/status/danger/fg',
        'color/status/danger/border',
        'color/status/info/bg',
        'color/status/info/fg',
        'color/status/info/border',
        'color/status/featured/bg',
        'color/status/featured/fg',
        'color/status/featured/border',
        'color/shadow/overlay',
        'color/shadow/modal',
        'color/content/primary',
        'color/action/danger/bg'
      ],
      state: ['color/action/danger/hover', 'color/action/danger/pressed'],
      layout: [
        'space/component/padding-lg',
        'radius/component/lg',
        'elevation/surface/overlay',
        'elevation/surface/modal',
        'blur/elevation/overlay',
        'blur/elevation/modal',
        'opacity/surface/scrim'
      ]
    }
  },
  {
    id: 'other',
    components: ['Affix', 'App', 'ConfigProvider', 'Util'],
    tokens: {
      color: [
        'color/surface/default',
        'color/content/primary',
        'color/border/default',
        'color/brand/secondary/bg',
        'color/brand/secondary/fg',
        'color/brand/secondary/subtle'
      ],
      state: ['color/border/focus'],
      layout: ['radius/component/md']
    }
  }
];

function getTokenNames(library: TokenLibrary, role: 'SEMANTIC'): Set<string> {
  return new Set(
    library.variables.collections
      .find((collection) => collection.role === role)
      ?.variables.map((variable) => variable.name) ?? []
  );
}

function getReferencedTokens(dimensions: CoverageDimension[]): Set<string> {
  return new Set(
    COMPONENT_COVERAGE_GROUPS.flatMap((group) => dimensions.flatMap((dimension) => group.tokens[dimension]))
  );
}

export function SemanticComponentCoverage({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  const semanticNames = getTokenNames(library, 'SEMANTIC');
  const text = copy.variables.semantic;

  const isDefined = (dimension: CoverageDimension, token: string) =>
    semanticNames.has(token);

  const referencedSemantic = getReferencedTokens(['color', 'state']);
  const unusedSemantic = [...semanticNames].filter((name) => !referencedSemantic.has(name)).sort();
  const unusedTokens = unusedSemantic;

  return (
    <div className="component-coverage">
      <div>
        <h4>{text.coverageTitle}</h4>
        <p>{text.coverageDescription}</p>
      </div>
      <div className="component-coverage__grid">
        {COMPONENT_COVERAGE_GROUPS.map((group) => {
          const activeDimensions = DIMENSION_ORDER.filter((dimension) => group.tokens[dimension].length > 0);
          const missingCount = activeDimensions.reduce(
            (total, dimension) => total + group.tokens[dimension].filter((token) => !isDefined(dimension, token)).length,
            0
          );

          return (
            <article key={group.id} className="component-coverage__card">
              <div className="component-coverage__header">
                <strong>{text.coverageGroups[group.id]}</strong>
                <span className={missingCount === 0 ? 'count-pill--success' : 'count-pill--danger'}>
                  {missingCount === 0 ? text.covered : `${missingCount} ${text.missing}`}
                </span>
              </div>
              <p>{group.components.join(' / ')}</p>
              {activeDimensions.map((dimension) => (
                <div key={dimension} className="component-coverage__dimension">
                  <span className="component-coverage__dimension-label">{text.coverageDimensions[dimension]}</span>
                  <div className="semantic-targets">
                    {group.tokens[dimension].map((token) => (
                      <code key={token} className={isDefined(dimension, token) ? '' : 'semantic-targets__missing'}>
                        {token}
                      </code>
                    ))}
                  </div>
                </div>
              ))}
            </article>
          );
        })}
      </div>
      <article className="component-coverage__card">
        <div className="component-coverage__header">
          <strong>{text.unusedTitle}</strong>
          <span className={unusedTokens.length === 0 ? 'count-pill--success' : 'count-pill--warning'}>
            {unusedTokens.length === 0 ? text.allReferenced : `${unusedTokens.length} ${text.unreferenced}`}
          </span>
        </div>
        <p>{text.unusedDescription}</p>
        {unusedTokens.length > 0 ? (
          <div className="semantic-targets">
            {unusedTokens.map((token) => (
              <code key={token} className="semantic-targets__unused">
                {token}
              </code>
            ))}
          </div>
        ) : null}
      </article>
    </div>
  );
}
