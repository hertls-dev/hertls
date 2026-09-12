import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { downloadJsonFiles } from '../../lib/download';
import { createFigmaExportFiles } from '../../lib/figmaDtcg';
import { createStylesExportFile } from '../../lib/figmaStyles';
import { createComponentsExportFile } from '../../lib/figmaComponents';
import { SectionCard } from '../../shared/ui/SectionCard';

interface ImportExportPanelProps {
  library: TokenLibrary;
  copy: AppCopy;
}

export function ImportExportPanel({ library, copy }: ImportExportPanelProps) {
  return (
    <SectionCard title={copy.importExport.title} description={copy.importExport.description}>
      <div className="button-grid">
        <button type="button" onClick={() => void downloadJsonFiles([
              ...createFigmaExportFiles(library),
              createStylesExportFile(library),
              createComponentsExportFile(library)
            ])}>
          {copy.importExport.actions.figmaDtcg}
        </button>
      </div>
    </SectionCard>
  );
}
