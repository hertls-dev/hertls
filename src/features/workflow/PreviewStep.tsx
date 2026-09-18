import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { ComponentPreview } from '../preview/ComponentPreview';
import { SpecValidationPanel } from '../spec-validation/SpecValidationPanel';
import { Disclosure } from '../../shared/ui/Disclosure';
import type { ImportedFigmaBundle } from '../../lib/figmaBundle';
import { BundleSummary } from '../import-export/BundleImportPanel';
import { Button } from '@/components/ui/button';

interface PreviewStepProps {
  library: TokenLibrary;
  importedBundle: ImportedFigmaBundle | null;
  checks: Parameters<typeof SpecValidationPanel>[0]['checks'];
  copy: AppCopy;
  errors: number;
  warnings: number;
  onContinue: () => void;
  onBack: () => void;
}

export function PreviewStep({ library, importedBundle, checks, copy, errors, warnings, onContinue, onBack }: PreviewStepProps) {
  const status = errors > 0
    ? copy.preview.statusBlocked.replace('{count}', String(errors))
    : warnings > 0
      ? copy.preview.statusAttention.replace('{count}', String(warnings))
      : copy.preview.statusReady;
  const tone = errors > 0 ? 'blocked' : warnings > 0 ? 'attention' : 'ready';

  return (
    <section className="workflow-step workflow-step--preview" aria-labelledby="preview-title">
      <header className="workflow-intro">
        <p className="eyebrow">{copy.sidebar.nav.preview}</p>
        <h1 id="preview-title">{copy.preview.title}</h1>
        <p>{copy.preview.description}</p>
      </header>

      {importedBundle ? (
        <section className="bundle-preview-context" aria-label={copy.bundle.imported}>
          <div>
            <p className="eyebrow">{copy.bundle.sourceImported}</p>
            <p>{importedBundle.summary.name}</p>
          </div>
          <BundleSummary summary={importedBundle.summary} copy={copy} />
        </section>
      ) : null}

      <ComponentPreview library={library} copy={copy} />

      <section className={`system-status system-status--${tone}`} aria-labelledby="system-status-title">
        <div>
          <p className="eyebrow">{copy.disclosure.collections}</p>
          <h2 id="system-status-title">{status}</h2>
        </div>
        <div className="system-status__checks">
          {copy.preview.checks.map((check) => <span key={check}>✓ {check}</span>)}
        </div>
      </section>

      <Disclosure title={copy.validation.title} meta={`${errors} ${copy.validation.summary.errors} · ${warnings} ${copy.validation.summary.warnings}`}>
        <SpecValidationPanel checks={checks} copy={copy} library={library} />
      </Disclosure>

      <div className="workflow-actions">
        <Button type="button" variant="secondary" onClick={onBack}>{copy.importExport.back}</Button>
        <Button type="button" onClick={onContinue} disabled={errors > 0}>{copy.preview.continue}</Button>
      </div>
    </section>
  );
}
