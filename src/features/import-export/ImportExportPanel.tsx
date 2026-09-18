import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { downloadBlob, downloadJson, downloadJsonFiles } from '../../lib/download';
import { createPortableDesignTokenExport } from '../../lib/payloads';
import { createIconsExportFile } from '../../lib/figmaIcons';
import { loadIconArtwork } from '../variables/IconLibraryEditor';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { Button } from '@/components/ui/button';
import { useAuth } from '../../lib/auth/AuthProvider';
import { LastFreeExportDialog } from '../auth/LastFreeExportDialog';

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
  const [spentLastFree, setSpentLastFree] = useState(false);
  const navigate = useNavigate();
  const { snapshot, access, exportBundle } = useAuth();

  /**
   * The paywall. Neither branch out of it is a disabled button: someone signed out and someone
   * out of quota both have a next step, and a button that does nothing is the one control that
   * cannot tell them what it is.
   *
   * The spend and the assembly are one request, so a refusal withholds the files themselves
   * rather than only saying no, and a failure costs nothing.
   */
  async function handleBundleClick(): Promise<void> {
    if (errors > 0 || exporting !== null) return;
    if (!gateOpen()) return;
    if (warnings > 0 && !window.confirm(copy.importExport.confirmWarnings.replace('{count}', String(warnings)))) return;

    const wasLastFree = access?.freeExportsLeft === 1;
    setExporting('bundle');
    try {
      downloadBlob('hertls-figma-bundle.zip', await exportBundle(library));
      // Shown after the bundle is in hand, not instead of it: the price lands best on someone
      // who has just seen the thing work.
      if (wasLastFree) setSpentLastFree(true);
    } catch {
      toast.error(copy.importExport.downloadError);
    } finally {
      setExporting(null);
    }
  }

  function bundleLabel(): string {
    if (errors > 0) return (errors === 1 ? copy.healthBar.exportBlockedOne : copy.healthBar.exportBlocked).replace('{count}', String(errors));
    if (exporting === 'bundle') return copy.importExport.preparing;
    if (snapshot && !access?.canExport) return copy.auth.gate.lockedButton;
    return copy.importExport.actions.figmaDtcg;
  }

  function bundleNote(): string | null {
    if (errors > 0) return null;
    if (!snapshot) return copy.auth.gate.signedOut;
    if (!access) return null;
    if (access.state === 'read_only') {
      return access.reason === 'freeExhausted'
        ? copy.auth.gate.lockedFree
        : copy.auth.gate.lockedExpired.replace('{date}', new Date(access.expiresAt!).toLocaleDateString());
    }
    if (access.freeExportsLeft === null) return null;
    return access.freeExportsLeft === 1
      ? copy.auth.gate.lastFree
      : copy.auth.gate.freeRemaining.replace('{n}', String(access.freeExportsLeft));
  }

  function handlePortableClick(): void {
    if (!gateOpen()) return;
    downloadJson('portable-tokens.json', createPortableDesignTokenExport(library));
  }

  /**
   * The advanced exports carry the same token system as the bundle, so a locked account must not
   * be able to reach one as a way around the other. They spend no credit — they are development
   * aids, not the deliverable — which leaves a free account able to take the JSON more than three
   * times. That is deliberate: it stops short of charging for a debugging view, and an account
   * that has spent its three exports is shut out of all of them.
   */
  function gateOpen(): boolean {
    if (!snapshot) {
      navigate('/login?next=%2F&from=export');
      return false;
    }
    if (!access?.canExport) {
      navigate('/activate?from=export');
      return false;
    }
    return true;
  }

  async function handleIconsClick(): Promise<void> {
    if (exporting !== null) return;

    setExporting('icons');
    try {
      await downloadJsonFiles([await createIconsExportFile(library, loadIconArtwork)]);
    } catch {
      toast.error(copy.importExport.downloadError);
    } finally {
      setExporting(null);
    }
  }

  const tone = errors > 0 ? 'blocked' : warnings > 0 || reviews > 0 ? 'attention' : 'ready';

  return (
    <SectionCard title={copy.importExport.title} description={copy.importExport.description}>
      <div className={`export-readiness export-readiness--${tone}`}>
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
            {bundleLabel()}
          </Button>
          {bundleNote() ? <span className="export-option__quota">{bundleNote()}</span> : null}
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

      <LastFreeExportDialog copy={copy} open={spentLastFree} onOpenChange={setSpentLastFree} />
    </SectionCard>
  );
}
