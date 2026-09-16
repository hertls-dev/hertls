import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { downloadJson, downloadJsonFiles } from '../../lib/download';
import { createPortableDesignTokenExport } from '../../lib/payloads';
import { createFigmaExportFiles } from '../../lib/figmaDtcg';
import { createStylesExportFile } from '../../lib/figmaStyles';
import { createComponentsExportFile } from '../../lib/figmaComponents';
import { createIconsExportFile } from '../../lib/figmaIcons';
import { SectionCard } from '../../shared/ui/SectionCard';

interface ImportExportPanelProps {
  library: TokenLibrary;
  copy: AppCopy;
  errors: number;
  warnings: number;
  reviews: number;
  onReview: () => void;
}

export function ImportExportPanel({ library, copy, errors, warnings, reviews, onReview }: ImportExportPanelProps) {
  async function downloadBundle(): Promise<void> {
    await downloadJsonFiles([
      ...createFigmaExportFiles(library),
      createStylesExportFile(library),
      createComponentsExportFile(library),
      await createIconsExportFile(library)
    ]);
  }

  function handleBundleClick(): void {
    if (errors > 0) return;
    if (warnings > 0 && !window.confirm(copy.importExport.confirmWarnings.replace('{count}', String(warnings)))) return;
    void downloadBundle();
  }

  async function downloadIcons(): Promise<void> {
    await downloadJsonFiles([await createIconsExportFile(library)]);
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
        <button type="button" className="export-readiness__review" onClick={onReview}>
          {copy.importExport.reviewCheck}
        </button>
        <div className="export-readiness__counts" role="group" aria-label={copy.importExport.beforeExport}>
          <span><strong>{errors}</strong>{copy.validation.summary.errors}</span>
          <span><strong>{warnings}</strong>{copy.validation.summary.warnings}</span>
          <span><strong>{reviews}</strong>{copy.validation.summary.reviews}</span>
        </div>
      </div>

      <div className="export-options">
        <article className="export-option export-option--primary">
          <div className="export-option__head">
            <span className="export-option__badge">{copy.importExport.primary}</span>
            <h3>{copy.importExport.actions.figmaDtcg}</h3>
          </div>
          <p>{copy.importExport.actionDescriptions.figmaDtcg}</p>
          <button type="button" onClick={handleBundleClick} disabled={errors > 0}>
            {errors > 0 ? copy.healthBar.exportBlocked.replace('{count}', String(errors)) : copy.importExport.actions.figmaDtcg}
          </button>
        </article>

        <article className="export-option">
          <h3>{copy.importExport.actions.portableTokens}</h3>
          <p>{copy.importExport.actionDescriptions.portableTokens}</p>
          <button type="button" onClick={() => downloadJson('portable-tokens.json', createPortableDesignTokenExport(library))}>
            {copy.importExport.actions.portableTokens}
          </button>
        </article>

        <article className="export-option">
          <h3>{copy.importExport.actions.iconsOnly}</h3>
          <p>{copy.importExport.actionDescriptions.iconsOnly}</p>
          <button type="button" onClick={() => void downloadIcons()}>
            {copy.importExport.actions.iconsOnly}
          </button>
          <span className="export-option__hint">{copy.importExport.iconsHint}</span>
        </article>
      </div>
    </SectionCard>
  );
}
