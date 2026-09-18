import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { ImportExportPanel } from '../import-export/ImportExportPanel';
import { PayloadPreview } from '../preview/PayloadPreview';
import { Disclosure } from '../../shared/ui/Disclosure';

interface DownloadStepProps {
  library: TokenLibrary;
  copy: AppCopy;
  errors: number;
  warnings: number;
  reviews: number;
  onReview: () => void;
  onBack: () => void;
}

export function DownloadStep({ library, copy, errors, warnings, reviews, onReview, onBack }: DownloadStepProps) {
  return (
    <section className="workflow-step workflow-step--download" aria-labelledby="download-title">
      <header className="workflow-intro">
        <p className="eyebrow">{copy.sidebar.nav.download}</p>
        <h1 id="download-title">{copy.importExport.title}</h1>
        <p>{copy.importExport.description}</p>
      </header>

      <ImportExportPanel
        library={library}
        copy={copy}
        errors={errors}
        warnings={warnings}
        reviews={reviews}
        onReview={onReview}
      />

      <section className="import-guide" aria-labelledby="import-guide-title">
        <p className="eyebrow">Figma desktop plugin</p>
        <h2 id="import-guide-title">{copy.importExport.importTitle}</h2>
        <ol>
          {copy.importExport.importSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </section>

      <Disclosure title={copy.importExport.advancedExports} meta={copy.disclosure.developerPayloads}>
        <PayloadPreview library={library} copy={copy} />
      </Disclosure>

      <div className="workflow-actions">
        <button type="button" className="button-secondary" onClick={onBack}>{copy.importExport.back}</button>
      </div>
    </section>
  );
}
