import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { AppCopy } from '../../i18n';
import { PublicNav } from '../../components/PublicNav';
import { BundleImportPanel } from './BundleImportPanel';
import { sampleLibrary } from '../../domain/sampleLibrary';
import { buildSyncedLibrary } from '../../lib/syncedLibrary';
import { loadLibrary, saveLibrary } from '../../lib/persistence';
import { saveCurrentStep } from '../../lib/uiState';
import type { ImportedFigmaBundle } from '../../lib/figmaBundle';

/**
 * Import used to be a panel halfway down the Create step, which asked a person who had come to
 * bring a bundle back to first scroll past three editors for the system they were replacing.
 * It is its own page now, reached from the home page, and it ends where it should: in Preview,
 * looking at the tokens that were just imported.
 *
 * The draft is only compared against here, never edited, so this page loads it from storage
 * rather than holding the workspace's state — adopting a bundle writes it back and hands off.
 */
export function ImportPage({ copy }: { copy: AppCopy }) {
  const navigate = useNavigate();
  const [draft] = useState(() => loadLibrary() ?? buildSyncedLibrary(sampleLibrary));
  const [bundle, setBundle] = useState<ImportedFigmaBundle | null>(null);

  function useImported(imported: ImportedFigmaBundle): void {
    saveLibrary(imported.library);
    saveCurrentStep('preview');
    navigate('/create?step=preview');
  }

  return (
    <main className="import-page" id="main-workspace" tabIndex={-1}>
      <div className="landing__backdrop" aria-hidden="true" />

      <PublicNav copy={copy} />

      <div className="import-page__container">
        <Button type="button" variant="ghost" className="import-page__back" onClick={() => navigate('/')}>
          {copy.auth.shared.back}
        </Button>

        <div className="import-page__intro">
          <p className="eyebrow">{copy.landing.import}</p>
          <h1>{copy.create.importTitle}</h1>
          <p>{copy.create.importDescription}</p>
        </div>

        <BundleImportPanel
          copy={copy}
          library={draft}
          bundle={bundle}
          onLoaded={setBundle}
          onUseImported={useImported}
          onKeepCurrent={() => setBundle(null)}
          hideHeading
        />

        <p className="import-page__alternative">
          {copy.landing.importAlternative} <Link to="/create">{copy.landing.create}</Link>
        </p>
      </div>
    </main>
  );
}
