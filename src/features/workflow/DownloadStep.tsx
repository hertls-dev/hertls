import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { ImportExportPanel } from '../import-export/ImportExportPanel';
import { PayloadPreview } from '../preview/PayloadPreview';
import { Disclosure } from '../../shared/ui/Disclosure';
import { Button } from '@/components/ui/button';

function downloadFigmaPlugin(): void {
  const link = document.createElement('a');
  link.href = '/hertls-figma-plugin.zip';
  link.download = 'hertls-figma-plugin.zip';
  link.click();
}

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
        <p className="eyebrow">{copy.importExport.pluginEyebrow}</p>
        <h2 id="import-guide-title">{copy.importExport.importTitle}</h2>
        <ol>
          {copy.importExport.importSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <Button type="button" onClick={downloadFigmaPlugin}>
          {copy.importExport.downloadPlugin}
        </Button>
      </section>

      <Disclosure title={copy.importExport.advancedExports} meta={copy.disclosure.developerPayloads}>
        <PayloadPreview library={library} copy={copy} />
      </Disclosure>

      <div className="workflow-actions">
        <Button type="button" variant="secondary" onClick={onBack}>{copy.importExport.back}</Button>
      </div>
    </section>
  );
}
