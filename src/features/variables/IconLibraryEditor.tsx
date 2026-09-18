import { useEffect } from 'react';
import type { AppCopy } from '../../i18n';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import {
  ICON_SETS,
  findIconSet,
  findIconWeight,
  iconCount,
  iconFamilyVariable,
  type IconArtwork,
  type IconLibrarySelection
} from '../../lib/iconCatalog';

/** The catalogue moved to `src/lib/iconCatalog.ts`; re-exported so no caller had to move with it. */
export * from '../../lib/iconCatalog';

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
