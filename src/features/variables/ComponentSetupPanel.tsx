import { useMemo, useState } from 'react';
import type { DesignVariable, FigmaVariableScope, TokenLibrary, VariableCollection } from '../../domain/types';
import { asAlias, findVariableValue } from '../../lib/derive';
import type { AppCopy } from '../../i18n';
import { Disclosure } from '../../shared/ui/Disclosure';

interface ComponentTokenDefinition {
  name: string;
  description: string;
  scopes: FigmaVariableScope[];
  /** Component tokens alias the consumable tier: Semantic or Brand. */
  source: 'Semantic' | 'Brand';
  target: string;
}

/**
 * The component layer stays intentionally narrow: it exists only for components whose
 * internals are reused often enough that a designer would otherwise re-pick the same
 * semantic token by hand every time. Anything a single instance needs stays an override.
 */
export const COMPONENT_DEFINITIONS: ComponentTokenDefinition[] = [
  // Button
  { name: 'button/primary/bg', description: 'Primary button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/bg' },
  { name: 'button/primary/fg', description: 'Primary button label and icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/primary/fg' },
  { name: 'button/primary/bg-hover', description: 'Primary button hover background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/hover' },
  { name: 'button/primary/bg-pressed', description: 'Primary button pressed background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/pressed' },
  { name: 'button/primary/bg-disabled', description: 'Primary button disabled background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/primary/disabled' },
  { name: 'button/secondary/bg', description: 'Secondary button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/secondary/bg' },
  { name: 'button/secondary/fg', description: 'Secondary button label and icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/secondary/fg' },
  { name: 'button/danger/bg', description: 'Destructive button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/danger/bg' },
  { name: 'button/danger/fg', description: 'Destructive button label and icon.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/danger/fg' },
  { name: 'button/base/border-focus', description: 'Button focus ring colour.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/focus' },
  { name: 'button/base/radius', description: 'Button corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'button/base/padding-x', description: 'Button horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'button/base/gap', description: 'Gap between button icon and label.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'button/base/height', description: 'Button height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/md' },
  { name: 'button/base/font-size', description: 'Button label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'button/base/border-width-focus', description: 'Button focus ring thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/focus' },

  // Button types antd exposes that the base set did not cover: a bordered default, a text
  // button and a link button. Dashed reuses the default tokens and changes only the dash.
  { name: 'button/secondary/border', description: 'Default button border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/default' },
  { name: 'button/text/bg', description: 'Text button background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/action/ghost/bg' },
  { name: 'button/text/fg', description: 'Text button label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/action/ghost/fg' },
  { name: 'button/link/fg', description: 'Link button label.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/link' },
  { name: 'button/base/fg-disabled', description: 'Disabled button label, on every type.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/disabled' },
  { name: 'button/base/border-disabled', description: 'Disabled button border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/disabled' },
  { name: 'button/base/icon-size', description: 'Button icon box at the default size.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },

  // The size axis. button/base/* is the middle size, so only large and small need their own.
  { name: 'button/size-lg/height', description: 'Large button height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'button/size-lg/padding-x', description: 'Large button horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-lg' },
  { name: 'button/size-lg/font-size', description: 'Large button label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/lg' },
  { name: 'button/size-lg/icon-size', description: 'Large button icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },
  { name: 'button/size-sm/height', description: 'Small button height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/sm' },
  { name: 'button/size-sm/padding-x', description: 'Small button horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'button/size-sm/font-size', description: 'Small button label size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'button/size-sm/icon-size', description: 'Small button icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Input
  { name: 'input/base/bg', description: 'Input background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/bg' },
  { name: 'input/base/fg', description: 'Input value text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/input/fg' },
  { name: 'input/base/fg-placeholder', description: 'Input placeholder text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/input/placeholder' },
  { name: 'input/base/border', description: 'Input border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/border' },
  { name: 'input/base/border-focus', description: 'Focused input border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/focus' },
  { name: 'input/base/border-error', description: 'Invalid input border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/input/error' },
  { name: 'input/base/bg-disabled', description: 'Disabled input background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/input/disabled-bg' },
  { name: 'input/base/fg-disabled', description: 'Disabled input text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/input/disabled-fg' },
  { name: 'input/base/radius', description: 'Input corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/md' },
  { name: 'input/base/padding-x', description: 'Input horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'input/base/height', description: 'Input height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/md' },
  { name: 'input/base/font-size', description: 'Input value size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'input/base/border-width', description: 'Input border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },

  // The size axis, same shape as the button's.
  { name: 'input/base/gap', description: 'Gap between an input affix and its value.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-xs' },
  { name: 'input/base/icon-size', description: 'Input affix icon box at the default size.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/md' },
  { name: 'input/size-lg/height', description: 'Large input height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/lg' },
  { name: 'input/size-lg/padding-x', description: 'Large input horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'input/size-lg/font-size', description: 'Large input value size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/lg' },
  { name: 'input/size-lg/icon-size', description: 'Large input affix icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/lg' },
  { name: 'input/size-sm/height', description: 'Small input height.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/control/sm' },
  { name: 'input/size-sm/padding-x', description: 'Small input horizontal padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-xs' },
  { name: 'input/size-sm/font-size', description: 'Small input value size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/sm' },
  { name: 'input/size-sm/icon-size', description: 'Small input affix icon box.', scopes: ['WIDTH_HEIGHT'], source: 'Semantic', target: 'size/icon/sm' },

  // Card
  { name: 'card/base/bg', description: 'Card background.', scopes: ['FRAME_FILL', 'SHAPE_FILL'], source: 'Semantic', target: 'color/surface/raised' },
  { name: 'card/base/fg', description: 'Card body text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'card/base/border', description: 'Card border.', scopes: ['STROKE_COLOR'], source: 'Semantic', target: 'color/border/subtle' },
  { name: 'card/base/radius', description: 'Card corner radius.', scopes: ['CORNER_RADIUS'], source: 'Semantic', target: 'radius/component/lg' },
  { name: 'card/base/padding', description: 'Card padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-md' },
  { name: 'card/base/gap', description: 'Gap between card blocks.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-md' },
  { name: 'card/base/border-width', description: 'Card border thickness.', scopes: ['STROKE_FLOAT'], source: 'Semantic', target: 'border-width/component/default' },
  { name: 'card/base/elevation', description: 'Card elevation level.', scopes: ['EFFECT_FLOAT'], source: 'Semantic', target: 'elevation/surface/raised' },

  { name: 'card/base/fg-title', description: 'Card title text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/primary' },
  { name: 'card/base/fg-body', description: 'Card supporting text.', scopes: ['TEXT_FILL'], source: 'Semantic', target: 'color/content/secondary' },
  { name: 'card/base/font-size-title', description: 'Card title size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/heading/sm' },
  { name: 'card/base/font-size-body', description: 'Card body size.', scopes: ['FONT_SIZE'], source: 'Semantic', target: 'font-size/body/md' },
  { name: 'card/size-sm/padding', description: 'Small card padding.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/padding-sm' },
  { name: 'card/size-sm/gap', description: 'Small card gap.', scopes: ['GAP'], source: 'Semantic', target: 'space/component/gap-sm' }
];

const COMPONENT_MODE = { id: 'default', name: 'Default' };

type ComponentTargetMap = Record<string, { source: ComponentTokenDefinition['source']; target: string }>;

export function deriveComponentMap(library: TokenLibrary): ComponentTargetMap {
  return Object.fromEntries(
    COMPONENT_DEFINITIONS.map((definition) => {
      const alias = asAlias(findVariableValue(library, 'COMPONENT', definition.name, 0));
      const source = alias?.collectionName;
      const usable = source === 'Semantic' || source === 'Brand';
      return [
        definition.name,
        usable && alias ? { source, target: alias.variableName } : { source: definition.source, target: definition.target }
      ];
    })
  );
}

export function createInitialComponentMap(): ComponentTargetMap {
  return Object.fromEntries(
    COMPONENT_DEFINITIONS.map((definition) => [definition.name, { source: definition.source, target: definition.target }])
  );
}

function toVariableId(name: string): string {
  return `component-${name.replace(/[/.]/g, '-')}`;
}

function toCssVariable(name: string): string {
  return `var(--${name.replace(/\//g, '-')})`;
}

/**
 * Colour and numeric roles now share the Semantic collection, so the source collection no
 * longer tells them apart — the target's family does. `color/` and `brand/` are colours;
 * every other family (space, radius, size, font-size, opacity, elevation…) is numeric.
 */
function resolvedTypeOf(target: string): DesignVariable['resolvedType'] {
  return target.startsWith('color/') || target.startsWith('brand/') ? 'COLOR' : 'FLOAT';
}

export function createComponentVariables(targetMap: ComponentTargetMap): DesignVariable[] {
  return COMPONENT_DEFINITIONS.map((definition) => {
    const binding = targetMap[definition.name] ?? definition;
    return {
      id: toVariableId(definition.name),
      name: definition.name,
      resolvedType: resolvedTypeOf(binding.target),
      description: definition.description,
      scopes: definition.scopes,
      codeSyntax: [{ platform: 'WEB', value: toCssVariable(definition.name) }],
      valuesByMode: {
        [COMPONENT_MODE.id]: {
          type: 'VARIABLE_ALIAS' as const,
          collectionName: binding.source,
          variableName: binding.target
        }
      }
    };
  });
}

export function updateComponentCollection(library: TokenLibrary, variables: DesignVariable[]): TokenLibrary {
  const componentCollection: VariableCollection = {
    id: 'collection-component',
    name: 'Component',
    role: 'COMPONENT',
    sortOrder: 5,
    hiddenFromPublishing: true,
    allowedConsumer: 'COMPONENT_INTERNAL',
    description: 'Component-internal tokens. Every value aliases Semantic, Spacing or Brand, never a primitive.',
    modes: [{ ...COMPONENT_MODE }],
    variables
  };

  const hasComponent = library.variables.collections.some((collection) => collection.role === 'COMPONENT');

  return {
    ...library,
    meta: { ...library.meta, updatedAt: new Date().toISOString() },
    variables: {
      ...library.variables,
      collections: hasComponent
        ? library.variables.collections.map((collection) =>
            collection.role === 'COMPONENT' ? { ...collection, ...componentCollection } : collection
          )
        : [...library.variables.collections, componentCollection].sort((a, b) => a.sortOrder - b.sortOrder)
    }
  };
}

function getConsumableNames(library: TokenLibrary, collectionName: string): string[] {
  return (
    library.variables.collections
      .find((collection) => collection.name === collectionName)
      ?.variables.map((variable) => variable.name)
      .sort() ?? []
  );
}

export function ComponentSetupPanel({
  library,
  onLibraryChange,
  copy
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
}) {
  const [targetMap, setTargetMap] = useState<ComponentTargetMap>(() => deriveComponentMap(library));
  const [synced, setSynced] = useState(false);
  const componentVariables = useMemo(() => createComponentVariables(targetMap), [targetMap]);
  const text = copy.variables.component;

  const optionsBySource = useMemo(
    () => ({
      'Semantic': getConsumableNames(library, 'Semantic'),
      'Brand': getConsumableNames(library, 'Brand')
    }),
    [library]
  );

  function updateTarget(tokenName: string, target: string): void {
    setTargetMap((current) => ({ ...current, [tokenName]: { ...current[tokenName], target } }));
  }

  function syncComponent(): void {
    onLibraryChange(updateComponentCollection(library, componentVariables));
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
        <button type="button" onClick={syncComponent}>
          {synced ? text.synced : text.syncToComponent}
        </button>
      </div>

      <Disclosure title={copy.disclosure.roleTable} meta={`${COMPONENT_DEFINITIONS.length} ${copy.disclosure.tokens}`}>
        <div className="semantic-table">
          <div className="semantic-table__row semantic-table__row--head">
            <span>{text.token}</span>
            <span>{text.source}</span>
            <span>{text.target}</span>
            <span>{copy.variables.semantic.scopes}</span>
          </div>
          {COMPONENT_DEFINITIONS.map((definition) => {
            const binding = targetMap[definition.name] ?? definition;
            const options = optionsBySource[binding.source];
            return (
              <div key={definition.name} className="semantic-table__row">
                <strong>{definition.name}</strong>
                <span className="scope-list">{binding.source}</span>
                <select value={binding.target} onChange={(event) => updateTarget(definition.name, event.target.value)}>
                  {options.includes(binding.target) ? null : <option value={binding.target}>{binding.target}</option>}
                  {options.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <span className="scope-list">{definition.scopes.join(', ')}</span>
              </div>
            );
          })}
        </div>
      </Disclosure>
    </div>
  );
}
