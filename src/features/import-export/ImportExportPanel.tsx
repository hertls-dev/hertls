import { useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { downloadJson, downloadJsonFiles } from '../../lib/download';
import { createPortableDesignTokenExport } from '../../lib/payloads';
import { createFigmaExportFiles } from '../../lib/figmaDtcg';
import { createStylesExportFile } from '../../lib/figmaStyles';
import { createComponentsExportFile } from '../../lib/figmaComponents';
import { createIconsExportFile } from '../../lib/figmaIcons';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { Button } from '@/components/ui/button';

interface ImportExportPanelProps {
  library: TokenLibrary;
  copy: AppCopy;
  errors: number;
  warnings: number;
  reviews: number;
  onReview: () => void;
}

export function ImportExportPanel({ library, copy, errors, warnings, reviews, onReview }: ImportExportPanelProps) {
  const [exporting, setExporting] = useState<'bundle' | 'icons' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  async function downloadBundle(): Promise<void> {
    await downloadJsonFiles([
      ...createFigmaExportFiles(library),
      createStylesExportFile(library),
      createComponentsExportFile(library),
      await createIconsExportFile(library)
    ]);
  }

  async function handleBundleClick(): Promise<void> {
    if (errors > 0 || exporting !== null) return;
    setExportError(null);
    if (warnings > 0 && !window.confirm(copy.importExport.confirmWarnings.replace('{count}', String(warnings)))) return;
    setExporting('bundle');
    try {
      await downloadBundle();
    } catch {
      setExportError(copy.importExport.downloadError);
    } finally {
      setExporting(null);
    }
  }


  function handlePortableClick(): void {
    setExportError(null);
    downloadJson('portable-tokens.json', createPortableDesignTokenExport(library));
  }

  async function handleIconsClick(): Promise<void> {
    if (exporting !== null) return;

    setExportError(null);
    setExporting('icons');
    try {
      await downloadJsonFiles([await createIconsExportFile(library)]);
    } catch {
      setExportError(copy.importExport.downloadError);
    } finally {
      setExporting(null);
    }
  }

  const tone = errors > 0 ? 'blocked' : warnings > 0 || reviews > 0 ? 'attention' : 'ready';
  const status = copy.importExport.readiness[tone];

  return (
    <SectionCard title={copy.importExport.title} description={copy.importExport.description}>
      <div className={`export-readiness export-readiness--${tone}`}>
        <div className="export-readiness__message" role="status" aria-live="polite" aria-atomic="true">
          <span className="export-readiness__dot" aria-hidden="true" />
          <div>
            <strong>{status.title}</strong>
            <span>{status.description}</span>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" className="export-readiness__review" onClick={onReview}>
          {copy.importExport.reviewCheck}
        </Button>
        <div className="export-readiness__counts" role="group" aria-label={copy.importExport.beforeExport}>
          <span><strong>{errors}</strong>{copy.validation.summary.errors}</span>
          <span><strong>{warnings}</strong>{copy.validation.summary.warnings}</span>
          <span><strong>{reviews}</strong>{copy.validation.summary.reviews}</span>
        </div>
      </div>

      <div className="export-options export-options--primary-only">
        <article className="export-option export-option--primary">
          <div className="export-option__head">
            <span className="export-option__badge">{copy.importExport.primary}</span>
            <h3>{copy.importExport.actions.figmaDtcg}</h3>
          </div>
          <p>{copy.importExport.actionDescriptions.figmaDtcg}</p>
          <Button type="button" onClick={() => void handleBundleClick()} disabled={errors > 0 || exporting !== null} aria-busy={exporting === 'bundle'}>
            {errors > 0
              ? (errors === 1 ? copy.healthBar.exportBlockedOne : copy.healthBar.exportBlocked).replace('{count}', String(errors))
              : exporting === 'bundle'
                ? copy.importExport.preparing
                : copy.importExport.actions.figmaDtcg}
          </Button>
        </article>

      </div>

      <Disclosure title={copy.importExport.advancedExports} meta={copy.disclosure.advanced}>
        <div className="export-options export-options--advanced">
          <article className="export-option">
            <h3>{copy.importExport.actions.portableTokens}</h3>
            <p>{copy.importExport.actionDescriptions.portableTokens}</p>
            <Button type="button" onClick={handlePortableClick}>{copy.importExport.actions.portableTokens}</Button>
          </article>
          <article className="export-option">
            <h3>{copy.importExport.actions.iconsOnly}</h3>
            <p>{copy.importExport.actionDescriptions.iconsOnly}</p>
            <Button type="button" onClick={() => void handleIconsClick()} disabled={exporting !== null} aria-busy={exporting === 'icons'}>
              {exporting === 'icons' ? copy.importExport.preparing : copy.importExport.actions.iconsOnly}
            </Button>
            <span className="export-option__hint">{copy.importExport.iconsHint}</span>
          </article>
        </div>
      </Disclosure>

      {exportError ? (
        <div className="export-error" role="alert">
          {exportError}
        </div>
      ) : null}
    </SectionCard>
  );
}
