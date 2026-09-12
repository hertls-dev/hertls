import type { TokenLibrary } from './types';

const cssVar = (name: string) => `var(--${name.split('/').join('-')})`;

export const sampleLibrary: TokenLibrary = {
  meta: {
    name: 'Hertls',
    version: '0.3.0',
    updatedAt: new Date().toISOString(),
    variableSpecVersion: 'Figma Variables Creation Spec v2.0',
    description:
      'Variables follow the uploaded Figma variable spec: numbered collections, semantic aliases, explicit modes, scopes and Web code syntax.'
  },
  variables: {
    creationPolicy: {
      sourceOfTruth: 'FIGMA',
      namingPattern: 'category/role/variant',
      themeModeNames: ['Light', 'Dark'],
      semanticModeName: 'Value',
      defaultDensityModes: ['Default', 'Compact', 'Comfortable'],
      enforceAliasForSemanticAndComponent: true,
      requireScopes: true,
      requireWebCodeSyntaxForColorAndSpacing: true,
      primitivesHiddenFromPublishing: true
    },
    collections: [
      {
        id: 'collection-theme',
        name: 'Theme',
        role: 'THEME',
        sortOrder: 1,
        hiddenFromPublishing: false,
        allowedConsumer: 'ALIAS_ONLY',
        description: 'Colour scales, one value per theme. Consumed through aliases, never bound directly to a layer.',
        modes: [
          { id: 'light', name: 'Light' },
          { id: 'dark', name: 'Dark' }
        ],
        variables: [
          {
            id: 'primitive-blue-9',
            name: 'color/primary/9',
            resolvedType: 'COLOR',
            description: 'OKLCH-generated brand blue step 9. Used through semantic aliases only.',
            scopes: ['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/primary/9') }],
            valuesByMode: {
              light: { r: 56 / 255, g: 30 / 255, b: 114 / 255, a: 1 }
            }
          },
          {
            id: 'primitive-blue-10',
            name: 'color/primary/10',
            resolvedType: 'COLOR',
            description: 'Darker action hover step. Used through semantic aliases only.',
            scopes: ['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/primary/10') }],
            valuesByMode: {
              light: { r: 33 / 255, g: 16 / 255, b: 80 / 255, a: 1 }
            }
          },
          {
            id: 'primitive-neutral-1',
            name: 'color/neutral/1',
            resolvedType: 'COLOR',
            description: 'Lightest neutral surface step.',
            scopes: ['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/neutral/1') }],
            valuesByMode: {
              light: { r: 252 / 255, g: 252 / 255, b: 252 / 255, a: 1 }
            }
          },
          {
            id: 'primitive-neutral-12',
            name: 'color/neutral/12',
            resolvedType: 'COLOR',
            description: 'Highest contrast neutral foreground step.',
            scopes: ['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/neutral/12') }],
            valuesByMode: {
              light: { r: 27 / 255, g: 27 / 255, b: 27 / 255, a: 1 }
            }
          }
        ]
      },
      {
        id: 'collection-scale',
        name: 'Scale',
        role: 'SCALE',
        sortOrder: 2,
        hiddenFromPublishing: false,
        allowedConsumer: 'ALIAS_ONLY',
        description: 'Numeric scales. One mode, because none of these values depend on the theme.',
        modes: [{ id: 'value', name: 'Value' }],
        variables: [
          {
            id: 'primitive-space-0',
            name: 'space/0',
            resolvedType: 'FLOAT',
            description: 'Base spacing value.',
            scopes: ['GAP'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('space/0') }],
            valuesByMode: { value: 0 }
          },
          {
            id: 'primitive-space-2',
            name: 'space/2',
            resolvedType: 'FLOAT',
            description: '8px spacing primitive.',
            scopes: ['GAP'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('space/2') }],
            valuesByMode: {
              value: 8
            }
          },
          {
            id: 'primitive-space-4',
            name: 'space/4',
            resolvedType: 'FLOAT',
            description: '16px spacing primitive.',
            scopes: ['GAP'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('space/4') }],
            valuesByMode: { value: 16 }
          },
          {
            id: 'primitive-radius-md',
            name: 'radius/md',
            resolvedType: 'FLOAT',
            description: '8px radius primitive.',
            scopes: ['CORNER_RADIUS'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('radius/md') }],
            valuesByMode: { value: 8 }
          }
        ]
      },
      {
        id: 'collection-semantic',
        name: 'Semantic',
        role: 'SEMANTIC',
        sortOrder: 3,
        hiddenFromPublishing: false,
        allowedConsumer: 'DESIGNERS',
        description: 'Designer-facing theme semantics. Values are aliases to primitives.',
        modes: [
          { id: 'light', name: 'Light' },
          { id: 'dark', name: 'Dark' }
        ],
        variables: [
          {
            id: 'semantic-surface-default',
            name: 'color/surface/default',
            resolvedType: 'COLOR',
            description: 'Default page surface.',
            scopes: ['FRAME_FILL', 'SHAPE_FILL'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/surface/default') }],
            valuesByMode: {
              light: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/neutral/1' },
              dark: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/neutral/12' }
            }
          },
          {
            id: 'semantic-content-primary',
            name: 'color/content/primary',
            resolvedType: 'COLOR',
            description: 'Primary body text and primary icons.',
            scopes: ['TEXT_FILL'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/content/primary') }],
            valuesByMode: {
              light: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/neutral/12' },
              dark: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/neutral/1' }
            }
          },
          {
            id: 'semantic-action-primary-bg',
            name: 'color/action/primary/bg',
            resolvedType: 'COLOR',
            description: 'Primary solid action background.',
            scopes: ['FRAME_FILL', 'SHAPE_FILL'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/action/primary/bg') }],
            valuesByMode: {
              light: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/primary/9' },
              dark: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/primary/10' }
            }
          },
          {
            id: 'semantic-action-primary-fg',
            name: 'color/action/primary/fg',
            resolvedType: 'COLOR',
            description: 'Foreground paired with primary action background.',
            scopes: ['TEXT_FILL'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('color/action/primary/fg') }],
            valuesByMode: {
              light: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/neutral/1' },
              dark: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/neutral/1' }
            }
          }
        ]
      },
      {
        id: 'collection-brand',
        name: 'Brand',
        role: 'BRAND',
        sortOrder: 4,
        hiddenFromPublishing: false,
        allowedConsumer: 'BRAND_OVERRIDES',
        description: 'Optional brand overlay. Keep this small and only override primary/accent/on-brand tokens.',
        modes: [
          { id: 'metacomp', name: 'MetaComp' },
          { id: 'alpay', name: 'ALPay' }
        ],
        variables: [
          {
            id: 'brand-action-primary-bg',
            name: 'brand/action/primary/bg',
            resolvedType: 'COLOR',
            description: 'Brand overlay for primary action background. Semantic aliases this per brand mode.',
            scopes: ['FRAME_FILL', 'SHAPE_FILL'],
            codeSyntax: [{ platform: 'WEB', value: cssVar('brand/action/primary/bg') }],
            valuesByMode: {
              metacomp: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/primary/9' },
              alpay: { type: 'VARIABLE_ALIAS', collectionName: 'Theme', variableName: 'color/primary/10' }
            }
          }
        ]
      }
    ]
  },
  styles: {
    paint: [
      {
        id: 'paint-surface-default',
        kind: 'PAINT',
        name: 'Color/Surface/Default',
        description: 'Right-panel paint style bound to color/surface/default.'
      },
      {
        id: 'paint-surface-raised',
        kind: 'PAINT',
        name: 'Color/Surface/Raised',
        description: 'Right-panel paint style bound to color/surface/raised.'
      },
      {
        id: 'paint-surface-sunken',
        kind: 'PAINT',
        name: 'Color/Surface/Sunken',
        description: 'Right-panel paint style bound to color/surface/sunken.'
      },
      {
        id: 'paint-content-primary',
        kind: 'PAINT',
        name: 'Color/Content/Primary',
        description: 'Right-panel paint style bound to color/content/primary.'
      },
      {
        id: 'paint-content-secondary',
        kind: 'PAINT',
        name: 'Color/Content/Secondary',
        description: 'Right-panel paint style bound to color/content/secondary.'
      },
      {
        id: 'paint-content-link',
        kind: 'PAINT',
        name: 'Color/Content/Link',
        description: 'Right-panel paint style bound to color/content/link.'
      },
      {
        id: 'paint-content-inverse',
        kind: 'PAINT',
        name: 'Color/Content/Inverse',
        description: 'Right-panel paint style bound to color/content/inverse.'
      },
      {
        id: 'paint-border-subtle',
        kind: 'PAINT',
        name: 'Color/Border/Subtle',
        description: 'Right-panel paint style bound to color/border/subtle.'
      },
      {
        id: 'paint-border-default',
        kind: 'PAINT',
        name: 'Color/Border/Default',
        description: 'Right-panel paint style bound to color/border/default.'
      },
      {
        id: 'paint-border-focus',
        kind: 'PAINT',
        name: 'Color/Border/Focus',
        description: 'Right-panel paint style bound to color/border/focus.'
      },
      {
        id: 'paint-action-primary-bg',
        kind: 'PAINT',
        name: 'Color/Action/Primary/Bg',
        description: 'Right-panel paint style bound to color/action/primary/bg.'
      },
      {
        id: 'paint-action-primary-fg',
        kind: 'PAINT',
        name: 'Color/Action/Primary/Fg',
        description: 'Right-panel paint style bound to color/action/primary/fg.'
      },
      {
        id: 'paint-action-danger-bg',
        kind: 'PAINT',
        name: 'Color/Action/Danger/Bg',
        description: 'Right-panel paint style bound to color/action/danger/bg.'
      },
      {
        id: 'paint-status-success-bg',
        kind: 'PAINT',
        name: 'Color/Status/Success/Bg',
        description: 'Right-panel paint style bound to color/status/success/bg.'
      },
      {
        id: 'paint-status-warning-bg',
        kind: 'PAINT',
        name: 'Color/Status/Warning/Bg',
        description: 'Right-panel paint style bound to color/status/warning/bg.'
      },
      {
        id: 'paint-status-danger-bg',
        kind: 'PAINT',
        name: 'Color/Status/Danger/Bg',
        description: 'Right-panel paint style bound to color/status/danger/bg.'
      },
      {
        id: 'paint-status-info-bg',
        kind: 'PAINT',
        name: 'Color/Status/Info/Bg',
        description: 'Right-panel paint style bound to color/status/info/bg.'
      }
    ],
    text: [
      {
        id: 'text-body-s',
        kind: 'TEXT',
        name: 'Typography/Body/S',
        description: 'Type ramp style. Size and line height bind to Spacing; family and weight stay in the Text Style.',
        fontFamily: 'Inter',
        fontStyle: 'Regular',
        fontSize: 14,
        lineHeight: 20,
        letterSpacing: 0
      },
      {
        id: 'text-body-m',
        kind: 'TEXT',
        name: 'Typography/Body/M',
        description: 'Type ramp style. Size and line height bind to Spacing; family and weight stay in the Text Style.',
        fontFamily: 'Inter',
        fontStyle: 'Regular',
        fontSize: 16,
        lineHeight: 24,
        letterSpacing: 0
      },
      {
        id: 'text-body-l',
        kind: 'TEXT',
        name: 'Typography/Body/L',
        description: 'Type ramp style. Size and line height bind to Spacing; family and weight stay in the Text Style.',
        fontFamily: 'Inter',
        fontStyle: 'Regular',
        fontSize: 20,
        lineHeight: 28,
        letterSpacing: 0
      },
      {
        id: 'text-heading-s',
        kind: 'TEXT',
        name: 'Typography/Heading/S',
        description: 'Type ramp style. Size and line height bind to Spacing; family and weight stay in the Text Style.',
        fontFamily: 'Inter',
        fontStyle: 'Bold',
        fontSize: 24,
        lineHeight: 32,
        letterSpacing: 0
      },
      {
        id: 'text-heading-m',
        kind: 'TEXT',
        name: 'Typography/Heading/M',
        description: 'Type ramp style. Size and line height bind to Spacing; family and weight stay in the Text Style.',
        fontFamily: 'Inter',
        fontStyle: 'Bold',
        fontSize: 32,
        lineHeight: 40,
        letterSpacing: 0
      },
      {
        id: 'text-heading-l',
        kind: 'TEXT',
        name: 'Typography/Heading/L',
        description: 'Type ramp style. Size and line height bind to Spacing; family and weight stay in the Text Style.',
        fontFamily: 'Inter',
        fontStyle: 'Bold',
        fontSize: 40,
        lineHeight: 48,
        letterSpacing: 0
      },
      {
        id: 'text-display-s',
        kind: 'TEXT',
        name: 'Typography/Display/S',
        description: 'Display type, above the heading ramp. Tracking tightens as the type grows.',
        fontFamily: 'Inter',
        fontStyle: 'Bold',
        fontSize: 48,
        lineHeight: 56,
        letterSpacing: -0.5
      },
      {
        id: 'text-display-m',
        kind: 'TEXT',
        name: 'Typography/Display/M',
        description: 'Display type for a hero or a landing section.',
        fontFamily: 'Inter',
        fontStyle: 'Bold',
        fontSize: 60,
        lineHeight: 68,
        letterSpacing: -1
      },
      {
        id: 'text-display-l',
        kind: 'TEXT',
        name: 'Typography/Display/L',
        description: 'The largest type in the system. One per screen, at most.',
        fontFamily: 'Inter',
        fontStyle: 'Bold',
        fontSize: 72,
        lineHeight: 80,
        letterSpacing: -1.5
      }
    ],
    effect: [
      {
        id: 'effect-raised',
        kind: 'EFFECT',
        name: 'Effect/Elevation/Raised',
        description: 'Raised elevation shadow. Blur radius binds to blur/elevation/raised and the colour to color/shadow/raised.',
        effect: {
          type: 'DROP_SHADOW',
          color: { r: 0, g: 0, b: 0, a: 0.08 },
          offset: { x: 0, y: 2 },
          radius: 6,
          spread: -1
        }
      },
      {
        id: 'effect-sticky',
        kind: 'EFFECT',
        name: 'Effect/Elevation/Sticky',
        description: 'Sticky elevation shadow. Blur radius binds to blur/elevation/sticky and the colour to color/shadow/sticky.',
        effect: {
          type: 'DROP_SHADOW',
          color: { r: 0, g: 0, b: 0, a: 0.12 },
          offset: { x: 0, y: 4 },
          radius: 10,
          spread: -2
        }
      },
      {
        id: 'effect-overlay',
        kind: 'EFFECT',
        name: 'Effect/Elevation/Overlay',
        description: 'Overlay elevation shadow. Blur radius binds to blur/elevation/overlay and the colour to color/shadow/overlay.',
        effect: {
          type: 'DROP_SHADOW',
          color: { r: 0, g: 0, b: 0, a: 0.16 },
          offset: { x: 0, y: 8 },
          radius: 20,
          spread: -4
        }
      },
      {
        id: 'effect-modal',
        kind: 'EFFECT',
        name: 'Effect/Elevation/Modal',
        description: 'Modal elevation shadow. Blur radius binds to blur/elevation/modal and the colour to color/shadow/modal.',
        effect: {
          type: 'DROP_SHADOW',
          color: { r: 0, g: 0, b: 0, a: 0.24 },
          offset: { x: 0, y: 16 },
          radius: 32,
          spread: -8
        }
      }
    ],
    grid: [
      {
        id: 'grid-mobile-4',
        kind: 'GRID',
        name: 'Grid/Mobile/4 Columns',
        description: 'Page grid. Figma exposes no binding API for grid styles, so the Spec Gate keeps these values in step with Spacing instead.',
        layoutGrid: {
          pattern: 'COLUMNS',
          count: 4,
          gutterSize: 16,
          alignment: 'STRETCH',
          offset: 16
        }
      },
      {
        id: 'grid-tablet-8',
        kind: 'GRID',
        name: 'Grid/Tablet/8 Columns',
        description: 'Page grid. Figma exposes no binding API for grid styles, so the Spec Gate keeps these values in step with Spacing instead.',
        layoutGrid: {
          pattern: 'COLUMNS',
          count: 8,
          gutterSize: 16,
          alignment: 'STRETCH',
          offset: 24
        }
      },
      {
        id: 'grid-desktop-12',
        kind: 'GRID',
        name: 'Grid/Desktop/12 Columns',
        description: 'Page grid. Figma exposes no binding API for grid styles, so the Spec Gate keeps these values in step with Spacing instead.',
        layoutGrid: {
          pattern: 'COLUMNS',
          count: 12,
          gutterSize: 16,
          alignment: 'STRETCH',
          offset: 48
        }
      }
    ]
  },
  bindings: [
    {
      id: 'bind-paint-surface-default',
      styleKind: 'PAINT',
      styleName: 'Color/Surface/Default',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/surface/default',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-surface-raised',
      styleKind: 'PAINT',
      styleName: 'Color/Surface/Raised',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/surface/raised',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-surface-sunken',
      styleKind: 'PAINT',
      styleName: 'Color/Surface/Sunken',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/surface/sunken',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-content-primary',
      styleKind: 'PAINT',
      styleName: 'Color/Content/Primary',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/content/primary',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-content-secondary',
      styleKind: 'PAINT',
      styleName: 'Color/Content/Secondary',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/content/secondary',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-content-link',
      styleKind: 'PAINT',
      styleName: 'Color/Content/Link',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/content/link',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-content-inverse',
      styleKind: 'PAINT',
      styleName: 'Color/Content/Inverse',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/content/inverse',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-border-subtle',
      styleKind: 'PAINT',
      styleName: 'Color/Border/Subtle',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/border/subtle',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-border-default',
      styleKind: 'PAINT',
      styleName: 'Color/Border/Default',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/border/default',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-border-focus',
      styleKind: 'PAINT',
      styleName: 'Color/Border/Focus',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/border/focus',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-action-primary-bg',
      styleKind: 'PAINT',
      styleName: 'Color/Action/Primary/Bg',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/action/primary/bg',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-action-primary-fg',
      styleKind: 'PAINT',
      styleName: 'Color/Action/Primary/Fg',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/action/primary/fg',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-action-danger-bg',
      styleKind: 'PAINT',
      styleName: 'Color/Action/Danger/Bg',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/action/danger/bg',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-status-success-bg',
      styleKind: 'PAINT',
      styleName: 'Color/Status/Success/Bg',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/status/success/bg',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-status-warning-bg',
      styleKind: 'PAINT',
      styleName: 'Color/Status/Warning/Bg',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/status/warning/bg',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-status-danger-bg',
      styleKind: 'PAINT',
      styleName: 'Color/Status/Danger/Bg',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/status/danger/bg',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-paint-status-info-bg',
      styleKind: 'PAINT',
      styleName: 'Color/Status/Info/Bg',
      property: 'paints[0].color',
      collectionName: 'Semantic',
      variableName: 'color/status/info/bg',
      note: 'Paint styles bind to the semantic role, never to a primitive.'
    },
    {
      id: 'bind-text-body-s-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Body/S',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/body/sm',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-body-s-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Body/S',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/body/sm',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-body-m-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Body/M',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/body/md',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-body-m-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Body/M',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/body/md',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-body-l-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Body/L',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/body/lg',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-body-l-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Body/L',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/body/lg',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-heading-s-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Heading/S',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/heading/sm',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-heading-s-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Heading/S',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/heading/sm',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-heading-m-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Heading/M',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/heading/md',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-heading-m-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Heading/M',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/heading/md',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-heading-l-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Heading/L',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/heading/lg',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-heading-l-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Heading/L',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/heading/lg',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-display-s-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Display/S',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/display/sm',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-display-s-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Display/S',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/display/sm',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-display-m-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Display/M',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/display/md',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-display-m-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Display/M',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/display/md',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-text-display-l-size',
      styleKind: 'TEXT',
      styleName: 'Typography/Display/L',
      property: 'fontSize',
      collectionName: 'Semantic',
      variableName: 'font-size/display/lg',
      note: 'Type size follows the density-aware ramp.'
    },
    {
      id: 'bind-text-display-l-line-height',
      styleKind: 'TEXT',
      styleName: 'Typography/Display/L',
      property: 'lineHeight',
      collectionName: 'Semantic',
      variableName: 'line-height/display/lg',
      note: 'Line height is paired with the font size of the same role.'
    },
    {
      id: 'bind-effect-raised-radius',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Raised',
      property: 'effects[0].radius',
      collectionName: 'Semantic',
      variableName: 'blur/elevation/raised',
      note: 'Blur radius comes from the elevation scale.'
    },
    {
      id: 'bind-effect-raised-color',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Raised',
      property: 'effects[0].color',
      collectionName: 'Semantic',
      variableName: 'color/shadow/raised',
      note: 'Shadow colour follows Light/Dark through the neutral alpha ramp.'
    },
    {
      id: 'bind-effect-sticky-radius',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Sticky',
      property: 'effects[0].radius',
      collectionName: 'Semantic',
      variableName: 'blur/elevation/sticky',
      note: 'Blur radius comes from the elevation scale.'
    },
    {
      id: 'bind-effect-sticky-color',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Sticky',
      property: 'effects[0].color',
      collectionName: 'Semantic',
      variableName: 'color/shadow/sticky',
      note: 'Shadow colour follows Light/Dark through the neutral alpha ramp.'
    },
    {
      id: 'bind-effect-overlay-radius',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Overlay',
      property: 'effects[0].radius',
      collectionName: 'Semantic',
      variableName: 'blur/elevation/overlay',
      note: 'Blur radius comes from the elevation scale.'
    },
    {
      id: 'bind-effect-overlay-color',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Overlay',
      property: 'effects[0].color',
      collectionName: 'Semantic',
      variableName: 'color/shadow/overlay',
      note: 'Shadow colour follows Light/Dark through the neutral alpha ramp.'
    },
    {
      id: 'bind-effect-modal-radius',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Modal',
      property: 'effects[0].radius',
      collectionName: 'Semantic',
      variableName: 'blur/elevation/modal',
      note: 'Blur radius comes from the elevation scale.'
    },
    {
      id: 'bind-effect-modal-color',
      styleKind: 'EFFECT',
      styleName: 'Effect/Elevation/Modal',
      property: 'effects[0].color',
      collectionName: 'Semantic',
      variableName: 'color/shadow/modal',
      note: 'Shadow colour follows Light/Dark through the neutral alpha ramp.'
    }
  ]
};
