import { useEffect, useRef, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { parseFigmaBundleFiles, type FigmaBundleSummary, type ImportedFigmaBundle } from '../../lib/figmaBundle';
import { resolveColor } from '../../lib/variableSpecRules';
import { rgbaToHex } from '../../lib/oklch';
import { Button } from '@/components/ui/button';

interface BundleImportPanelProps {
  copy: AppCopy;
  library: TokenLibrary;
  bundle: ImportedFigmaBundle | null;
  onLoaded: (bundle: ImportedFigmaBundle) => void;
  onUseImported: (bundle: ImportedFigmaBundle) => void;
  onKeepCurrent: () => void;
  /** The import page states the same thing in its own heading; inside a step, the panel says it. */
  hideHeading?: boolean;
}

function metric(label: string, value: string | number): ReactNode {
  return <span className="bundle-summary__metric"><strong>{value}</strong> {label}</span>;
}

function summaryForLibrary(library: TokenLibrary, copy: AppCopy): FigmaBundleSummary {
  const variableCount = library.variables.collections.reduce((total, collection) => total + collection.variables.length, 0);
  const styleCount = Object.values(library.styles).reduce((total, styles) => total + styles.length, 0);
  const font = library.variables.collections
    .flatMap((collection) => collection.variables)
    .find((variable) => variable.name === 'font-family/sans');
  const fontValue = font && Object.values(font.valuesByMode).find((value): value is string => typeof value === 'string');
  const primary = resolveColor(library, 'Theme', 'color/primary/9', 'Light');
  return {
    name: copy.bundle.current,
    files: [],
    collections: library.variables.collections.map((collection) => ({
      name: collection.name,
      hiddenFromPublishing: collection.hiddenFromPublishing,
      modes: collection.modes.map((mode) => ({
        name: mode.name,
        fileName: '',
        variableCount: collection.variables.filter((variable) => mode.id in variable.valuesByMode).length
      }))
    })),
    variableCount,
    styleCount,
    bindingCount: library.bindings.length,
    componentSetCount: 0,
    iconSetCount: 0,
    fontFamily: fontValue ?? null,
    primaryColor: primary ? rgbaToHex(primary) : null,
    warnings: []
  };
}

export function BundleSummary({ summary, copy }: { summary: FigmaBundleSummary; copy: AppCopy }): ReactNode {
  return (
    <div className="bundle-summary">
      <div className="bundle-summary__heading">
        <strong>{summary.name}</strong>
        <span>{copy.create.importedFiles.replace('{count}', String(summary.files.length))}</span>
      </div>
      <div className="bundle-summary__metrics">
        {metric(copy.bundle.variables, summary.variableCount)}
        {metric(copy.bundle.styles, summary.styleCount)}
        {metric(copy.bundle.bindings, summary.bindingCount)}
        {metric(copy.bundle.components, summary.componentSetCount)}
        {metric(copy.bundle.iconSets, summary.iconSetCount)}
      </div>
      <div className="bundle-summary__details">
        {summary.primaryColor ? <span>{copy.bundle.primary}: <code>{summary.primaryColor}</code></span> : null}
        {summary.fontFamily ? <span>{copy.bundle.font}: <code>{summary.fontFamily}</code></span> : null}
      </div>
      {summary.warnings.map((warning) => <p className="bundle-summary__warning" key={warning}>{warning}</p>)}
    </div>
  );
}

export function BundleImportPanel({ copy, library, bundle, onLoaded, onUseImported, onKeepCurrent, hideHeading = false }: BundleImportPanelProps): ReactNode {
  const inputRef = useRef<HTMLInputElement>(null);
  const current = summaryForLibrary(library, copy);

  // Fires once per successful import: `bundle` is parent state, so this only re-runs when a new
  // bundle actually lands, not on every render.
  useEffect(() => {
    if (bundle) toast.success(copy.create.importReady);
  }, [bundle, copy.create.importReady]);

  async function handleFiles(files: FileList | null): Promise<void> {
    if (!files || files.length === 0) return;
    try {
      const imported = await parseFigmaBundleFiles(Array.from(files));
      onLoaded(imported);
    } catch {
      toast.error(copy.create.importError);
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <section className={hideHeading ? 'bundle-import bundle-import--bare' : 'bundle-import'} aria-label={hideHeading ? copy.create.importTitle : undefined} aria-labelledby={hideHeading ? undefined : 'bundle-import-title'}>
      {hideHeading ? null : (
        <div className="bundle-import__copy">
          <p className="eyebrow">{copy.create.importedLabel}</p>
          <h2 id="bundle-import-title">{copy.create.importTitle}</h2>
          <p>{copy.create.importDescription}</p>
        </div>
      )}
      <input
        ref={inputRef}
        className="bundle-import__input"
        type="file"
        accept=".json,application/json"
        multiple
        aria-label={copy.create.importButton}
        onChange={(event) => void handleFiles(event.target.files)}
      />
      <Button type="button" variant="secondary" onClick={() => inputRef.current?.click()}>
        {copy.create.importButton}
      </Button>
      {bundle ? (
        <div className="bundle-import__result">
          <BundleSummary summary={bundle.summary} copy={copy} />
          <div className="bundle-import__comparison" aria-label={`${copy.bundle.imported} / ${copy.bundle.current}`}>
            <span><strong>{copy.bundle.imported}</strong> {bundle.summary.variableCount} {copy.bundle.variables}</span>
            <span><strong>{copy.bundle.current}</strong> {current.variableCount} {copy.bundle.variables}</span>
            <span className={bundle.summary.variableCount === current.variableCount && bundle.summary.primaryColor === current.primaryColor && bundle.summary.fontFamily === current.fontFamily ? 'is-same' : 'is-changed'}>
              {bundle.summary.variableCount === current.variableCount && bundle.summary.primaryColor === current.primaryColor && bundle.summary.fontFamily === current.fontFamily ? copy.bundle.same : copy.bundle.changed}
            </span>
          </div>
          <div className="bundle-import__actions">
            <Button type="button" onClick={() => onUseImported(bundle)}>{copy.create.importReplace}</Button>
            <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onKeepCurrent}>{copy.create.importKeepCurrent}</Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
