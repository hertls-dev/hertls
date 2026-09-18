import { useEffect, useMemo, useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { applyGlobalFont } from '../../lib/globalFont';
import { applyGeneratedStyles, colorRoleFamily, generateStyles, listColorFamilies } from '../../lib/generatedStyles';
import { deriveFontFamily } from '../variables/FontFamilyEditor';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

/**
 * Which colour-role families publish a paint style is the one judgement in the styles layer,
 * so it is the one thing this panel asks. Everything else — the names, the bindings, the text
 * and effect styles — follows from the roles and is not worth a control.
 */
export function deriveStyleFamilies(library: TokenLibrary): string[] {
  const available = listColorFamilies(library).map((entry) => entry.family);
  const published = new Set(
    library.bindings
      .filter((binding) => binding.styleKind === 'PAINT')
      .map((binding) => colorRoleFamily(binding.variableName))
  );

  // A library with no paint styles at all — a fresh one — publishes every family rather than
  // none. The alternative reads as "the styles layer is off", which is not what empty means.
  return published.size === 0 ? available : available.filter((family) => published.has(family));
}

export function StylesSetupPanel({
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
  const families = useMemo(() => listColorFamilies(library), [library]);
  const [selected, setSelected] = useState<string[]>(() => deriveStyleFamilies(library));
  const [synced, setSynced] = useState(false);
  // Sorted before comparing: `selected` reflects checkbox click order, which is not the order
  // `deriveStyleFamilies` reconstructs from the library's bindings, so an unsorted compare would
  // still read dirty immediately after a Sync that changed nothing but that order.
  const dirty = useMemo(
    () => JSON.stringify([...selected].sort()) !== JSON.stringify([...deriveStyleFamilies(library)].sort()),
    [selected, library]
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const preview = useMemo(
    () => generateStyles(library, selected, deriveFontFamily(library)),
    [library, selected]
  );

  function toggleFamily(family: string): void {
    setSelected((current) =>
      current.includes(family) ? current.filter((entry) => entry !== family) : [...current, family]
    );
  }

  function syncStyles(): void {
    // The typeface is re-applied afterwards because generating the text styles replaces every
    // TEXT binding, the fontFamily binding included. The Spec Gate treats a text style with no
    // fontFamily binding as an error, which is exactly how this was caught.
    onLibraryChange(
      applyGlobalFont(applyGeneratedStyles(library, preview), deriveFontFamily(library))
    );
    setSynced(true);
    window.setTimeout(() => setSynced(false), 1600);
  }

  return (
    <div className="styles-setup">
      <div className="styles-setup__intro">
        <div>
          <p className="eyebrow">{copy.styles.setup.eyebrow}</p>
          <h3>{copy.styles.setup.title}</h3>
          <p>{copy.styles.setup.description}</p>
        </div>
        <div className="styles-setup__sync">
          <span className="styles-setup__counts">
            {copy.styles.setup.counts
              .replace('{paint}', String(preview.paint.length))
              .replace('{text}', String(preview.text.length))
              .replace('{effect}', String(preview.effect.length))
              .replace('{bindings}', String(preview.bindings.length))}
          </span>
          <Button type="button" onClick={syncStyles}>
            {synced ? copy.styles.setup.synced : copy.styles.setup.sync}
          </Button>
        </div>
      </div>

      <div className="family-grid">
        {families.map((entry) => (
          <label key={entry.family} className="family-toggle">
            <Checkbox
              checked={selected.includes(entry.family)}
              onCheckedChange={() => toggleFamily(entry.family)}
            />
            <span>
              <strong>{entry.family}</strong>
              <small>{copy.styles.setup.roleCount.replace('{count}', String(entry.roles.length))}</small>
            </span>
          </label>
        ))}
      </div>

      <p className="styles-setup__note">{copy.styles.setup.gridNote}</p>
    </div>
  );
}
