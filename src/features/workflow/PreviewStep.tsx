import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { ComponentPreview } from '../preview/ComponentPreview';
import { SpecValidationPanel } from '../spec-validation/SpecValidationPanel';
import { Disclosure } from '../../shared/ui/Disclosure';
import { Button } from '@/components/ui/button';

interface PreviewStepProps {
  library: TokenLibrary;
  checks: Parameters<typeof SpecValidationPanel>[0]['checks'];
  copy: AppCopy;
  errors: number;
  warnings: number;
  onContinue: () => void;
  onBack: () => void;
}

export function PreviewStep({ library, checks, copy, errors, warnings, onContinue, onBack }: PreviewStepProps) {
  return (
    <section className="workflow-step workflow-step--preview" aria-labelledby="preview-title">
      <header className="workflow-intro">
        <p className="eyebrow">{copy.sidebar.nav.preview}</p>
        <h1 id="preview-title">{copy.preview.title}</h1>
        <p>{copy.preview.description}</p>
      </header>

      <ComponentPreview library={library} copy={copy} />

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
