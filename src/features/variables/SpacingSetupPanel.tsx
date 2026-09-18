import { useEffect, useMemo, useState } from 'react';
import type { DesignVariable, FigmaVariableScope, TokenLibrary } from '../../domain/types';
import { asAlias, asNumber, findVariableValue } from '../../lib/derive';
import { SEMANTIC_MODES, updateSemanticCollection, upsertSemanticVariables } from './SemanticSetupPanel';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';
import { TokenSelect } from '../../shared/ui/TokenSelect';
import { Button } from '@/components/ui/button';

type DensityMode = 'default' | 'compact' | 'comfortable';

const DENSITY_MODES: DensityMode[] = ['default', 'compact', 'comfortable'];

interface SpacingTokenDefinition {
  name: string;
  description: string;
  scopes: FigmaVariableScope[];
  /** Default mode is an alias into Primitives; the other densities are literal overrides. */
  primitive: string;
  compact: number;
  comfortable: number;
}

const SPACING_DEFINITIONS: SpacingTokenDefinition[] = [
  {
    name: 'space/component/padding-xs',
    description: 'Padding for dense inline components such as Tag and Badge.',
    scopes: ['GAP'],
    primitive: 'space/1',
    compact: 2,
    comfortable: 6
  },
  {
    name: 'space/component/padding-sm',
    description: 'Padding for compact controls and navigation items.',
    scopes: ['GAP'],
    primitive: 'space/2',
    compact: 6,
    comfortable: 12
  },
  {
    name: 'space/component/padding-md',
    description: 'Default component horizontal/vertical padding.',
    scopes: ['GAP'],
    primitive: 'space/4',
    compact: 12,
    comfortable: 20
  },
  {
    name: 'space/component/padding-lg',
    description: 'Padding for dialogs, drawers and other large containers.',
    scopes: ['GAP'],
    primitive: 'space/6',
    compact: 20,
    comfortable: 32
  },
  {
    name: 'space/component/gap-xs',
    description: 'Gap between tightly coupled children such as label and control.',
    scopes: ['GAP'],
    primitive: 'space/1',
    compact: 2,
    comfortable: 6
  },
  {
    name: 'space/component/gap-sm',
    description: 'Default gap between component children.',
    scopes: ['GAP'],
    primitive: 'space/2',
    compact: 4,
    comfortable: 12
  },
  {
    name: 'space/component/gap-md',
    description: 'Gap between grouped blocks inside a container.',
    scopes: ['GAP'],
    primitive: 'space/4',
    compact: 12,
    comfortable: 20
  },
  {
    name: 'space/layout/section',
    description: 'Vertical rhythm between page sections.',
    scopes: ['GAP'],
    primitive: 'space/8',
    compact: 24,
    comfortable: 40
  },
  {
    name: 'space/layout/page',
    description: 'Outer page gutter.',
    scopes: ['GAP'],
    primitive: 'space/12',
    compact: 32,
    comfortable: 64
  },
  {
    name: 'radius/component/sm',
    description: 'Radius for dense controls, menu items and inline chips.',
    scopes: ['CORNER_RADIUS'],
    primitive: 'radius/sm',
    compact: 2,
    comfortable: 6
  },
  {
    name: 'radius/component/md',
    description: 'Default radius for buttons, inputs and small containers.',
    scopes: ['CORNER_RADIUS'],
    primitive: 'radius/md',
    compact: 6,
    comfortable: 10
  },
  {
    name: 'radius/component/lg',
    description: 'Radius for cards, modals, drawers and popovers.',
    scopes: ['CORNER_RADIUS'],
    primitive: 'radius/lg',
    compact: 8,
    comfortable: 16
  },
  {
    name: 'radius/component/pill',
    description: 'Fully rounded radius for avatars, pills and switches.',
    scopes: ['CORNER_RADIUS'],
    primitive: 'radius/full',
    compact: 9999,
    comfortable: 9999
  }
,
  {
    name: 'size/control/sm',
    description: 'Height of compact controls such as small buttons and inputs.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/control-sm',
    compact: 28,
    comfortable: 36
  },
  {
    name: 'size/control/md',
    description: 'Default control height.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/control-md',
    compact: 36,
    comfortable: 44
  },
  {
    name: 'size/control/lg',
    description: 'Height of prominent controls and primary calls to action.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/control-lg',
    compact: 44,
    comfortable: 52
  },
  {
    name: 'size/icon/sm',
    description: 'Icon size inside dense controls and inline text.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/icon-sm',
    compact: 14,
    comfortable: 18
  },
  {
    name: 'size/icon/md',
    description: 'Default icon size.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/icon-md',
    compact: 18,
    comfortable: 22
  },
  {
    name: 'size/icon/lg',
    description: 'Icon size for empty states and feature moments.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/icon-lg',
    compact: 22,
    comfortable: 26
  },
  {
    name: 'size/toggle/track-md',
    description: 'Track width of a default switch.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/toggle-track-md',
    compact: 40,
    comfortable: 48
  },
  {
    name: 'size/toggle/track-sm',
    description: 'Track width of a small switch.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/toggle-track-sm',
    compact: 28,
    comfortable: 36
  },
  {
    name: 'size/toggle/height-md',
    description: 'Track height of a default switch.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/toggle-height-md',
    compact: 22,
    comfortable: 28
  },
  {
    name: 'size/toggle/height-sm',
    description: 'Track height of a small switch.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/toggle-height-sm',
    compact: 14,
    comfortable: 20
  },
  {
    name: 'size/toggle/thumb-md',
    description: 'Thumb diameter of a default switch.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/toggle-thumb-md',
    compact: 18,
    comfortable: 24
  },
  {
    name: 'size/toggle/thumb-sm',
    description: 'Thumb diameter of a small switch.',
    scopes: ['WIDTH_HEIGHT'],
    primitive: 'size/toggle-thumb-sm',
    compact: 10,
    comfortable: 16
  },
  {
    name: 'size/toggle/inset',
    description: 'Inset between a switch track and its thumb.',
    scopes: ['GAP'],
    primitive: 'size/toggle-inset',
    compact: 2,
    comfortable: 2
  },
  {
    name: 'border-width/component/divider',
    description: 'Hairline dividers and table rules.',
    scopes: ['STROKE_FLOAT'],
    primitive: 'border-width/hairline',
    compact: 0.5,
    comfortable: 0.5
  },
  {
    name: 'border-width/component/default',
    description: 'Default component outline.',
    scopes: ['STROKE_FLOAT'],
    primitive: 'border-width/subtle',
    compact: 1,
    comfortable: 1
  },
  {
    name: 'border-width/component/emphasis',
    description: 'Outline for selected or emphasised components.',
    scopes: ['STROKE_FLOAT'],
    primitive: 'border-width/strong',
    compact: 2,
    comfortable: 2
  },
  {
    name: 'border-width/component/focus',
    description: 'Focus ring thickness.',
    scopes: ['STROKE_FLOAT'],
    primitive: 'border-width/focus',
    compact: 3,
    comfortable: 3
  },
  {
    name: 'font-size/body/sm',
    description: 'Secondary and helper body text.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/sm',
    compact: 13,
    comfortable: 15
  },
  {
    name: 'font-size/body/md',
    description: 'Default body text.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/md',
    compact: 15,
    comfortable: 17
  },
  {
    name: 'font-size/body/lg',
    description: 'Lead paragraphs and prominent body text.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/lg',
    compact: 18,
    comfortable: 22
  },
  {
    name: 'font-size/heading/sm',
    description: 'Section heading.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/xl',
    compact: 22,
    comfortable: 26
  },
  {
    name: 'font-size/heading/md',
    description: 'Page heading.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/2xl',
    compact: 28,
    comfortable: 36
  },
  {
    name: 'font-size/heading/lg',
    description: 'Largest section heading.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/3xl',
    compact: 36,
    comfortable: 44
  },
  {
    name: 'font-size/display/sm',
    description: 'Display type: marketing headers and empty-state titles, above the heading ramp.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/4xl',
    compact: 42,
    comfortable: 54
  },
  {
    name: 'font-size/display/md',
    description: 'Display type for a hero or a landing section.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/5xl',
    compact: 52,
    comfortable: 68
  },
  {
    name: 'font-size/display/lg',
    description: 'The largest type in the system. One per screen, at most.',
    scopes: ['FONT_SIZE'],
    primitive: 'font-size/display',
    compact: 60,
    comfortable: 84
  },
  {
    name: 'line-height/body/sm',
    description: 'Line height paired with font-size/body/sm.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/sm',
    compact: 18,
    comfortable: 22
  },
  {
    name: 'line-height/body/md',
    description: 'Line height paired with font-size/body/md.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/md',
    compact: 22,
    comfortable: 26
  },
  {
    name: 'line-height/body/lg',
    description: 'Line height paired with font-size/body/lg.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/lg',
    compact: 26,
    comfortable: 32
  },
  {
    name: 'line-height/heading/sm',
    description: 'Line height paired with font-size/heading/sm.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/xl',
    compact: 30,
    comfortable: 36
  },
  {
    name: 'line-height/heading/md',
    description: 'Line height paired with font-size/heading/md.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/2xl',
    compact: 36,
    comfortable: 44
  },
  {
    name: 'line-height/display/sm',
    description: 'Line height paired with font-size/display/sm.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/4xl',
    compact: 50,
    comfortable: 62
  },
  {
    name: 'line-height/display/md',
    description: 'Line height paired with font-size/display/md.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/5xl',
    compact: 60,
    comfortable: 76
  },
  {
    name: 'line-height/display/lg',
    description: 'Line height paired with font-size/display/lg.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/display',
    compact: 68,
    comfortable: 92
  },
  {
    name: 'line-height/heading/lg',
    description: 'Line height paired with font-size/heading/lg.',
    scopes: ['LINE_HEIGHT'],
    primitive: 'line-height/3xl',
    compact: 44,
    comfortable: 52
  },
  {
    name: 'opacity/state/disabled',
    description: 'Disabled component opacity.',
    scopes: ['OPACITY'],
    primitive: 'opacity/7',
    compact: 0.4,
    comfortable: 0.4
  },
  {
    name: 'opacity/state/hover',
    description: 'Hover wash over an interactive surface.',
    scopes: ['OPACITY'],
    primitive: 'opacity/2',
    compact: 0.08,
    comfortable: 0.08
  },
  {
    name: 'opacity/state/pressed',
    description: 'Pressed wash over an interactive surface.',
    scopes: ['OPACITY'],
    primitive: 'opacity/3',
    compact: 0.12,
    comfortable: 0.12
  },
  {
    name: 'opacity/surface/scrim',
    description: 'Modal and drawer scrim opacity.',
    scopes: ['OPACITY'],
    primitive: 'opacity/8',
    compact: 0.56,
    comfortable: 0.56
  },
  {
    name: 'blur/elevation/raised',
    description: 'Shadow blur radius for cards and raised panels.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'blur/sm',
    compact: 6,
    comfortable: 6
  },
  {
    name: 'blur/elevation/sticky',
    description: 'Shadow blur radius for sticky headers and toolbars.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'blur/md',
    compact: 10,
    comfortable: 10
  },
  {
    name: 'blur/elevation/overlay',
    description: 'Shadow blur radius for popovers, dropdowns and tooltips.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'blur/lg',
    compact: 20,
    comfortable: 20
  },
  {
    name: 'blur/elevation/modal',
    description: 'Shadow blur radius for modals and drawers.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'blur/xl',
    compact: 32,
    comfortable: 32
  },
  {
    name: 'elevation/surface/flat',
    description: 'Flush surfaces with no shadow.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'elevation/0',
    compact: 0,
    comfortable: 0
  },
  {
    name: 'elevation/surface/raised',
    description: 'Cards and raised panels.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'elevation/1',
    compact: 1,
    comfortable: 1
  },
  {
    name: 'elevation/surface/sticky',
    description: 'Sticky headers and toolbars.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'elevation/2',
    compact: 2,
    comfortable: 2
  },
  {
    name: 'elevation/surface/overlay',
    description: 'Popovers, dropdowns and tooltips.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'elevation/3',
    compact: 3,
    comfortable: 3
  },
  {
    name: 'elevation/surface/modal',
    description: 'Modals and drawers.',
    scopes: ['EFFECT_FLOAT'],
    primitive: 'elevation/4',
    compact: 4,
    comfortable: 4
  }
];

type SpacingOverrides = Record<string, { primitive: string; compact: number; comfortable: number }>;

export function deriveOverrides(library: TokenLibrary): SpacingOverrides {
  return Object.fromEntries(
    SPACING_DEFINITIONS.map((definition) => [
      definition.name,
      {
        primitive: asAlias(findVariableValue(library, 'SEMANTIC', definition.name, 0))?.variableName ?? definition.primitive,
        compact: asNumber(findVariableValue(library, 'SEMANTIC', definition.name, 1)) ?? definition.compact,
        comfortable: asNumber(findVariableValue(library, 'SEMANTIC', definition.name, 2)) ?? definition.comfortable
      }
    ])
  );
}

export function createInitialOverrides(): SpacingOverrides {
  return Object.fromEntries(
    SPACING_DEFINITIONS.map((definition) => [
      definition.name,
      { primitive: definition.primitive, compact: definition.compact, comfortable: definition.comfortable }
    ])
  );
}

function toVariableId(name: string): string {
  return `spacing-${name.replace(/[/.]/g, '-')}`;
}

function toCssVariable(name: string): string {
  return `var(--${name.replace(/\//g, '-')})`;
}

/** Numeric roles live in Semantic beside the colour roles; the density modes are Semantic's. */
export function createSpacingVariables(overrides: SpacingOverrides): DesignVariable[] {
  return SPACING_DEFINITIONS.map((definition) => {
    const override = overrides[definition.name] ?? definition;
    return {
      id: toVariableId(definition.name),
      name: definition.name,
      resolvedType: 'FLOAT',
      description: definition.description,
      scopes: definition.scopes,
      codeSyntax: [{ platform: 'WEB', value: toCssVariable(definition.name) }],
      valuesByMode: {
        [SEMANTIC_MODES[0].id]: {
          type: 'VARIABLE_ALIAS' as const,
          collectionName: 'Scale',
          variableName: override.primitive
        },
        [SEMANTIC_MODES[1].id]: override.compact,
        [SEMANTIC_MODES[2].id]: override.comfortable
      }
    };
  });
}


function getPrimitiveFloatNames(library: TokenLibrary): string[] {
  return (
    library.variables.collections
      .find((collection) => collection.role === 'SCALE')
      ?.variables.filter((variable) => variable.resolvedType === 'FLOAT')
      .map((variable) => variable.name)
      .sort() ?? []
  );
}

export function SpacingSetupPanel({
  library,
  onLibraryChange,
  copy,
  onDirtyChange
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [overrides, setOverrides] = useState<SpacingOverrides>(() => deriveOverrides(library));
  const [synced, setSynced] = useState(false);
  const dirty = useMemo(
    () => JSON.stringify(overrides) !== JSON.stringify(deriveOverrides(library)),
    [overrides, library]
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  /**
   * `<details>` keeps its children mounted whether it is open or not, so this reference table
   * was in the DOM from first paint even though it starts collapsed. It is built on demand now.
   */
  const [tableOpen, setTableOpen] = useState(false);
  const primitiveFloatNames = useMemo(() => getPrimitiveFloatNames(library), [library]);
  const spacingVariables = useMemo(() => createSpacingVariables(overrides), [overrides]);
  const text = copy.variables.spacing;

  function updatePrimitive(tokenName: string, primitiveName: string): void {
    setOverrides((current) => ({ ...current, [tokenName]: { ...current[tokenName], primitive: primitiveName } }));
  }

  function updateDensity(tokenName: string, mode: 'compact' | 'comfortable', rawValue: string): void {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) {
      return;
    }
    setOverrides((current) => ({ ...current, [tokenName]: { ...current[tokenName], [mode]: parsed } }));
  }

  function syncSpacing(): void {
    onLibraryChange(updateSemanticCollection(library, upsertSemanticVariables(library, spacingVariables)));
    setSynced(true);
    window.setTimeout(() => setSynced(false), 1600);
  }

  return (
    <div className="semantic-setup">
      <div className="primitive-setup__intro">
        <div>
          <p className="eyebrow">{text.eyebrow}</p>
          <h3>{text.title}</h3>
          <p>{text.description}</p>
        </div>
        <Button type="button" onClick={syncSpacing}>
          {synced ? text.synced : text.syncToSpacing}
        </Button>
      </div>

      <Disclosure
        title={copy.disclosure.roleTable}
        meta={`${SPACING_DEFINITIONS.length} ${copy.disclosure.roles}`}
        onToggle={setTableOpen}
      >
        {tableOpen ? (
        <div className="semantic-table semantic-table--spacing">
          <div className="semantic-table__row semantic-table__row--head">
            <span>{text.token}</span>
            {DENSITY_MODES.map((mode) => (
              <span key={mode}>{text.modes[mode]}</span>
            ))}
            <span>{copy.variables.semantic.scopes}</span>
          </div>
          {SPACING_DEFINITIONS.map((definition) => {
            const override = overrides[definition.name] ?? definition;
            return (
              <div key={definition.name} className="semantic-table__row">
                <strong>{definition.name}</strong>
                <TokenSelect
                  value={override.primitive}
                  options={primitiveFloatNames}
                  onChange={(target) => updatePrimitive(definition.name, target)}
                  ariaLabel={definition.name}
                />
                {(['compact', 'comfortable'] as const).map((mode) => (
                  <input
                    key={mode}
                    type="number"
                    min={0}
                    value={override[mode]}
                    onChange={(event) => updateDensity(definition.name, mode, event.target.value)}
                  />
                ))}
                <span className="scope-list">{definition.scopes.join(', ')}</span>
              </div>
            );
          })}
        </div>
        ) : null}
      </Disclosure>
    </div>
  );
}

export { SPACING_DEFINITIONS };
