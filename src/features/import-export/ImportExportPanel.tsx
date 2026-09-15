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
}

export function ImportExportPanel({ library, copy, errors, warnings }: ImportExportPanelProps) {
  // The icons file is built on demand because its glyph catalogue is a dynamic import: it is a
  // hundred kilobytes that only this button needs, and it should not sit in the chunk a designer
  // downloads to look at a colour ramp.
  async function downloadBundle(): Promise<void> {
    await downloadJsonFiles([
      ...createFigmaExportFiles(library),
      createStylesExportFile(library),
      createComponentsExportFile(library),
      await createIconsExportFile(library)
    ]);
  }

  // Only the one-click bundle is gated: it is the plugin-ready deliverable the Spec Gate is
  // actually about. Icons-only and the portable JSON serve different, narrower purposes and
  // are not what "export" means in the PRD's acceptance criteria.
  function handleBundleClick(): void {
    if (errors > 0) return;
    if (warnings > 0 && !window.confirm(copy.importExport.confirmWarnings.replace('{count}', String(warnings)))) return;
    void downloadBundle();
  }

  async function downloadIcons(): Promise<void> {
    await downloadJsonFiles([await createIconsExportFile(library)]);
  }

  return (
    <SectionCard title={copy.importExport.title} description={copy.importExport.description}>
      <div className="button-grid">
        <button type="button" onClick={handleBundleClick} disabled={errors > 0}>
          {errors > 0 ? copy.healthBar.exportBlocked.replace('{count}', String(errors)) : copy.importExport.actions.figmaDtcg}
        </button>
        {/*
          Icons on their own, because the set is usually chosen after the system is already in
          Figma. Dropping this one file into the plugin builds the Icons Library page without
          touching a single variable.
        */}
        <button type="button" onClick={() => void downloadIcons()}>
          {copy.importExport.actions.iconsOnly}
        </button>
        {/*
          Neither Figma file nor plugin payload: the whole library — variables, styles and
          bindings — in a shape a system that is not Figma can read. It is the only export that
          survives leaving this toolchain, which is why it belongs beside the bundle rather
          than among the plugin payloads.
        */}
        <button
          type="button"
          onClick={() => downloadJson('portable-tokens.json', createPortableDesignTokenExport(library))}
        >
          {copy.importExport.actions.portableTokens}
        </button>
      </div>
      <p className="import-export__hint">{copy.importExport.iconsHint}</p>
    </SectionCard>
  );
}
