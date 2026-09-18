import { useEffect } from 'react';
import type { DesignVariable, TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { findCollection } from '../../lib/derive';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * The icon sets the system ships with, held the way the typeface is: a Scale primitive per chosen
 * set, with the Semantic role `icon-family/default` aliasing the first of them.
 *
 * Both shipped sets are *icon fonts*, not SVG bundles, which is what lets a Figma variable carry
 * them at all — an icon font is a font family, so each token is a STRING scoped to FONT_FAMILY and
 * behaves like every other typeface token in the library. Phosphor splits its weights into
 * separate families, so the weight is part of the resolved family name rather than a second token.
 *
 * The selection is a list, and an empty list is a real answer: a library with no icon set yet is
 * the state every file starts in, and nothing downstream may assume an icon token exists.
 */

/** Primitive name for one set. The selection is the set of these that exist. */
export function iconFamilyVariable(setId: string): string {
  return `icon-family/${setId}`;
}

/** The role every consumer reads. Present only while at least one set is chosen. */
export const ICON_FAMILY_ROLE = 'icon-family/default';

export interface IconWeight {
  id: string;
  label: string;
  /** The font family this weight actually registers, which is what the token stores. */
  family: string;
  /** The class the web font expects alongside the per-icon class. */
  className: string;
}

export interface IconSet {
  id: string;
  name: string;
  package: string;
  version: string;
  license: string;
  repository: string;
  /**
   * Stated here rather than counted from the catalogue, because the catalogue is 100KB of glyph
   * data that only the export needs. A test holds this number to what the catalogue actually has.
   */
  iconCount: number;
  weights: IconWeight[];
  /**
   * Named rather than positional: the weights are listed light-to-heavy so the dropdown reads
   * the way the set does, which puts Thin first — not the weight anything should fall back to.
   */
  defaultWeight: string;
  /** Stylesheet that registers the font, used for the preview in this panel. */
  stylesheet: (weight: IconWeight) => string;
  /** Per-icon class, given an icon name in the set's own spelling. */
  iconClass: (weight: IconWeight, icon: string) => string;
  /** A handful of icons that exist in this set, for the preview row. */
  sample: string[];
  /**
   * What each set calls the icons the components need.
   *
   * Components ask for a role — the thing the icon means — because the two sets disagree on four
   * of the seven names. Spelling `magnifying-glass` into a Button would have quietly bound nothing
   * the moment someone adopted Lucide.
   */
  roles: Record<IconRole, string>;
}

export type IconRole =
  | 'add'
  | 'search'
  | 'close'
  | 'success'
  | 'info'
  | 'warning'
  | 'error'
  | 'chevron-up'
  | 'chevron-down'
  | 'chevron-right'
  | 'spinner'
  | 'empty'
  | 'chevron-left'
  | 'ellipsis'
  | 'calendar'
  | 'clock'
  | 'star'
  | 'upload'
  | 'more'
  | 'image'
  | 'reload';

/**
 * Versions are pinned rather than floating: the token records a font family, and a set that
 * renames or re-maps a glyph between minor versions would silently change what a component shows.
 * `scripts/build-icon-catalog.mjs` pins the same versions, and a test holds the two together.
 */
export const ICON_SETS: IconSet[] = [
  {
    id: 'phosphor',
    name: 'Phosphor',
    package: '@phosphor-icons/web',
    version: '2.1.2',
    license: 'MIT',
    repository: 'https://github.com/phosphor-icons/homepage',
    iconCount: 1512,
    weights: [
      { id: 'thin', label: 'Thin', family: 'Phosphor-Thin', className: 'ph-thin' },
      { id: 'light', label: 'Light', family: 'Phosphor-Light', className: 'ph-light' },
      { id: 'regular', label: 'Regular', family: 'Phosphor', className: 'ph' },
      { id: 'bold', label: 'Bold', family: 'Phosphor-Bold', className: 'ph-bold' },
      { id: 'fill', label: 'Fill', family: 'Phosphor-Fill', className: 'ph-fill' },
      { id: 'duotone', label: 'Duotone', family: 'Phosphor-Duotone', className: 'ph-duotone' }
    ],
    defaultWeight: 'regular',
    stylesheet: (weight) => `https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/${weight.id}/style.css`,
    iconClass: (weight, icon) => `${weight.className} ph-${icon}`,
    sample: ['house', 'magnifying-glass', 'user', 'gear', 'bell', 'check-circle', 'trash', 'arrow-right'],
    roles: {
      add: 'plus',
      search: 'magnifying-glass',
      close: 'x',
      success: 'check-circle',
      info: 'info',
      warning: 'warning',
      error: 'x-circle',
      // Phosphor draws these as carets; Lucide as chevrons. Same role, different drawing.
      'chevron-up': 'caret-up',
      'chevron-down': 'caret-down',
      'chevron-right': 'caret-right',
      spinner: 'spinner-gap',
      empty: 'tray',
      'chevron-left': 'caret-left',
      ellipsis: 'dots-three',
      calendar: 'calendar-blank',
      clock: 'clock',
      star: 'star',
      upload: 'upload-simple',
      more: 'dots-three-vertical',
      image: 'image',
      reload: 'arrow-clockwise'
    }
  },
  {
    id: 'lucide',
    name: 'Lucide',
    package: 'lucide-static',
    version: '1.45.0',
    license: 'ISC',
    repository: 'https://github.com/lucide-icons/lucide',
    iconCount: 1834,
    // Lucide draws one stroke-based style, so its weight axis has a single value. Keeping the
    // shape means the panel needs no special case for a set with one weight.
    weights: [{ id: 'regular', label: 'Regular', family: 'lucide', className: '' }],
    defaultWeight: 'regular',
    stylesheet: () => 'https://cdn.jsdelivr.net/npm/lucide-static@1.45.0/font/lucide.css',
    iconClass: (_weight, icon) => `icon-${icon}`,
    sample: ['house', 'search', 'user', 'settings', 'bell', 'circle-check', 'trash', 'arrow-right'],
    roles: {
      add: 'plus',
      search: 'search',
      close: 'x',
      success: 'circle-check',
      info: 'info',
      warning: 'triangle-alert',
      error: 'circle-x',
      'chevron-up': 'chevron-up',
      'chevron-down': 'chevron-down',
      'chevron-right': 'chevron-right',
      spinner: 'loader-circle',
      empty: 'inbox',
      'chevron-left': 'chevron-left',
      ellipsis: 'ellipsis',
      calendar: 'calendar',
      clock: 'clock',
      star: 'star',
      upload: 'upload',
      more: 'ellipsis-vertical',
      image: 'image',
      reload: 'refresh-cw'
    }
  }
];

/** The size the components take their icons from. Vectors, so one source scales to every slot. */
export const COMPONENT_ICON_SIZE = 24;

/** The component a role resolves to on the Icons Library page, e.g. `Phosphor/24/x`. */
export function iconComponentName(setId: string, role: IconRole): string {
  const set = findIconSet(setId);
  return set.name + '/' + COMPONENT_ICON_SIZE + '/' + set.roles[role];
}

/** One set at one weight, as the geometry the plugin draws. */
export interface IconArtwork {
  set: string;
  weight: string;
  /** The artwork package and its version, which is not the font package the token records. */
  package: string;
  version: string;
  viewBox: string;
  /** Phosphor is filled artwork; Lucide is strokes of a constant width. */
  render: 'fill' | 'stroke';
  strokeWidth?: number;
  source: string;
  /** Icon name to the markup that lives inside its `<svg>`, verbatim. */
  icons: Record<string, string>;
}

/**
 * The artwork, one file per set *and* weight, fetched only when something needs the geometry.
 *
 * Together they are megabytes; separately, adopting Phosphor Bold loads one file and never touches
 * the other five. `import.meta.glob` is what keeps them separate chunks rather than one import that
 * drags in every weight.
 */
const ARTWORK = import.meta.glob('../../domain/icons/*.json');

export async function loadIconArtwork(setId: string, weightId: string): Promise<IconArtwork> {
  const suffix = `/${setId}-${weightId}.json`;
  const path = Object.keys(ARTWORK).find((candidate) => candidate.endsWith(suffix));
  if (!path) throw new Error(`No icon artwork for ${setId} ${weightId}. Run scripts/build-icon-catalog.mjs.`);
  const loaded = (await ARTWORK[path]()) as { default: IconArtwork };
  return loaded.default;
}

export function iconCount(setId: string): number {
  return ICON_SETS.find((candidate) => candidate.id === setId)?.iconCount ?? 0;
}

export interface IconLibraryChoice {
  set: string;
  weight: string;
}

/** Ordered, and allowed to be empty — the first entry is what `icon-family/default` points at. */
export type IconLibrarySelection = IconLibraryChoice[];

export const DEFAULT_ICON_LIBRARY: IconLibrarySelection = [{ set: 'phosphor', weight: 'regular' }];

export function createInitialIconLibrary(): IconLibrarySelection {
  return DEFAULT_ICON_LIBRARY.map((choice) => ({ ...choice }));
}

export function findIconSet(setId: string): IconSet {
  return ICON_SETS.find((candidate) => candidate.id === setId) ?? ICON_SETS[0];
}

export function findIconWeight(set: IconSet, weightId: string): IconWeight {
  const named = set.weights.find((candidate) => candidate.id === weightId);
  if (named) return named;
  return set.weights.find((candidate) => candidate.id === set.defaultWeight) ?? set.weights[0];
}

/** The font family a choice resolves to — the single value its token carries. */
export function resolveIconFamily(choice: IconLibraryChoice): string {
  return findIconWeight(findIconSet(choice.set), choice.weight).family;
}

/**
 * Reads the selection back out of the library so the control re-opens on what was synced, in the
 * order it was synced: the Scale collection keeps its variables in insertion order, and the first
 * chosen set is the one the semantic role points at.
 */
export function deriveIconLibrary(library: TokenLibrary): IconLibrarySelection {
  const scale = findCollection(library, 'SCALE');
  if (!scale) return [];

  const selection: IconLibrarySelection = [];
  for (const variable of scale.variables) {
    const set = ICON_SETS.find((candidate) => iconFamilyVariable(candidate.id) === variable.name);
    if (!set) continue;
    const family = variable.valuesByMode.value;
    if (typeof family !== 'string') continue;
    const weight = set.weights.find((candidate) => candidate.family === family);
    selection.push({ set: set.id, weight: (weight ?? findIconWeight(set, set.defaultWeight)).id });
  }
  return selection;
}

export function createIconFamilyVariables(selection: IconLibrarySelection): DesignVariable[] {
  return selection.map((choice) => {
    const set = findIconSet(choice.set);
    const weight = findIconWeight(set, choice.weight);
    const name = iconFamilyVariable(set.id);
    const variable: DesignVariable = {
      id: `scale-icon-family-${set.id}`,
      name,
      resolvedType: 'STRING',
      description: `${set.name} ${weight.label} (${set.package}@${set.version}, ${set.license}), ${iconCount(set.id)} icons.`,
      scopes: ['FONT_FAMILY'],
      codeSyntax: [{ platform: 'WEB', value: `var(--${name.replace(/\//g, '-')})` }],
      valuesByMode: { value: weight.family }
    };
    return variable;
  });
}

/**
 * The preview needs the real font, so each chosen set's stylesheet is appended on demand. Links are
 * kept once added: flipping between sets to compare them should not refetch either one.
 */
function useIconFonts(hrefs: string[]): void {
  const key = hrefs.join('|');
  useEffect(() => {
    if (typeof document === 'undefined') return;
    for (const href of key.split('|').filter(Boolean)) {
      if (document.querySelector(`link[data-icon-font="${href}"]`)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.iconFont = href;
      document.head.append(link);
    }
  }, [key]);
}

export function IconLibraryEditor({
  iconLibrary,
  onIconLibraryChange,
  copy,
  simplified = false
}: {
  iconLibrary: IconLibrarySelection;
  onIconLibraryChange: (selection: IconLibrarySelection) => void;
  copy: AppCopy;
  simplified?: boolean;
}) {
  const text = copy.variables.iconLibrary;
  const chosen = new Map(iconLibrary.map((choice) => [choice.set, choice]));

  useIconFonts(
    iconLibrary.map((choice) => {
      const set = findIconSet(choice.set);
      return set.stylesheet(findIconWeight(set, choice.weight));
    })
  );

  function toggle(setId: string, on: boolean): void {
    if (!on) {
      onIconLibraryChange(iconLibrary.filter((choice) => choice.set !== setId));
      return;
    }
    // Appended, not inserted: the first chosen set is what `icon-family/default` resolves to, and
    // ticking a second box should not quietly repoint the role.
    onIconLibraryChange([...iconLibrary, { set: setId, weight: findIconSet(setId).defaultWeight }]);
  }

  function setWeight(setId: string, weightId: string): void {
    onIconLibraryChange(iconLibrary.map((choice) => (choice.set === setId ? { ...choice, weight: weightId } : choice)));
  }

  if (simplified) {
    const selected = iconLibrary[0];
    return (
      <fieldset className="iconlib-editor iconlib-editor--simplified">
        <legend className="sr-only">{text.title}</legend>
        <RadioGroup
          value={selected?.set ?? 'none'}
          onValueChange={(value) => {
            if (value === 'none') {
              onIconLibraryChange([]);
              return;
            }
            onIconLibraryChange([{ set: value, weight: findIconSet(value).defaultWeight }]);
          }}
        >
          <label className="iconlib-choice">
            <RadioGroupItem value="none" />
            <span><strong>None</strong><small>No icon library in this system</small></span>
          </label>
          {ICON_SETS.slice().sort((a, b) => a.name.localeCompare(b.name)).map((set) => {
            const choice = selected?.set === set.id ? selected : undefined;
            const weight = findIconWeight(set, choice?.weight ?? set.defaultWeight);
            return (
              <div className={`iconlib-choice-row${choice ? ' iconlib-choice-row--selected' : ''}`} key={set.id}>
                <label className="iconlib-choice">
                  <RadioGroupItem value={set.id} />
                  <span><strong>{set.name}</strong><small>{set.id === 'lucide' ? 'Regular' : 'Vector icon library'}</small></span>
                </label>
                {choice && set.weights.length > 1 ? (
                  <label className="iconlib-choice-row__weight">
                    <span>{text.weightLabel}</span>
                    <Select value={weight.id} onValueChange={(value) => onIconLibraryChange([{ set: set.id, weight: value }])}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {set.weights.map((option) => (
                          <SelectItem key={option.id} value={option.id}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                ) : null}
              </div>
            );
          })}
        </RadioGroup>
      </fieldset>
    );
  }

  return (
    <div className="iconlib-editor">
      <p>{text.description}</p>

      <div className="iconlib-editor__sets">
        {ICON_SETS.map((set) => {
          const choice = chosen.get(set.id);
          const weight = findIconWeight(set, choice?.weight ?? set.defaultWeight);
          const isDefault = iconLibrary[0]?.set === set.id;

          return (
            <div key={set.id} className={`iconlib-set${choice ? ' iconlib-set--on' : ''}`}>
              <div className="iconlib-set__head">
                <label className="iconlib-set__toggle">
                  <Checkbox
                    checked={Boolean(choice)}
                    onCheckedChange={(checked) => toggle(set.id, checked === true)}
                  />
                  <span>{set.name}</span>
                </label>
                {isDefault ? <span className="iconlib-set__badge">{text.defaultBadge}</span> : null}
                <label className="iconlib-set__weight">
                  <span>{text.weightLabel}</span>
                  <Select
                    value={weight.id}
                    disabled={!choice || set.weights.length === 1}
                    onValueChange={(value) => setWeight(set.id, value)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {set.weights.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
              </div>

              <div className="iconlib-editor__preview" aria-label={`${set.name} — ${text.previewLabel}`}>
                {set.sample.map((icon) => (
                  <i key={icon} className={set.iconClass(weight, icon)} title={icon} aria-hidden="true" />
                ))}
              </div>

              <p className="iconlib-set__facts">
                <code>
                  {set.package}@{set.version}
                </code>
                {' · '}
                {iconCount(set.id)} {text.countLabel}
                {' · '}
                {set.license}
                {choice ? (
                  <>
                    {' · '}
                    <code>{iconFamilyVariable(set.id)}</code> = <code>{weight.family}</code>
                  </>
                ) : null}
              </p>
            </div>
          );
        })}
      </div>

      <p className="iconlib-editor__note">{iconLibrary.length === 0 ? text.emptyNote : text.note}</p>
    </div>
  );
}
