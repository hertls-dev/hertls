import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { sampleLibrary } from './domain/sampleLibrary';
import { buildSyncedLibrary } from './lib/syncedLibrary';
import type { TokenLibrary } from './domain/types';
import { AppShell } from './components/AppShell';
import { StepBar, computeStepStatuses } from './components/StepBar';
import { HealthBar } from './components/HealthBar';
import { Disclosure } from './shared/ui/Disclosure';
import { VariablesManager } from './features/variables/VariablesManager';
import { StylesManager } from './features/styles/StylesManager';
import { BindingsManager } from './features/bindings/BindingsManager';
import { PayloadPreview } from './features/preview/PayloadPreview';
import { SpecValidationPanel } from './features/spec-validation/SpecValidationPanel';
import { CreateStep } from './features/workflow/CreateStep';
import { PreviewStep } from './features/workflow/PreviewStep';
import { DownloadStep } from './features/workflow/DownloadStep';
import { deriveSystemColors, type SystemColorInput } from './features/variables/ColorRampGenerator';
import { deriveFontFamily } from './features/variables/FontFamilyEditor';
import { deriveIconLibrary, type IconLibrarySelection } from './features/variables/IconLibraryEditor';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from './lib/language';
import { clearLibrary, loadLibrary, saveLibrary, savedAt } from './lib/persistence';
import { validateVariableSpec } from './lib/variableSpecRules';
import { loadCurrentStep, saveCurrentStep, type StepId } from './lib/uiState';
import type { ImportedFigmaBundle } from './lib/figmaBundle';

export default function App() {
  const [restored] = useState(() => loadLibrary());
  const [library, setLibrary] = useState<TokenLibrary>(() => restored ?? buildSyncedLibrary(sampleLibrary));
  const [restoredFrom, setRestoredFrom] = useState<string | null>(() => (restored ? savedAt() : null));
  const { language, copy, setLanguage } = useLanguage();
  const [colors, setColors] = useState<SystemColorInput[]>(() => deriveSystemColors(library));
  const [fontFamily, setFontFamily] = useState(() => deriveFontFamily(library));
  const [iconLibrary, setIconLibrary] = useState<IconLibrarySelection>(() => deriveIconLibrary(library));
  // `?step=download` is how the activation page hands someone back to the export they were
  // stopped at, so it wins over whatever step was saved from an earlier visit.
  const [searchParams] = useSearchParams();
  const [currentStep, setCurrentStep] = useState<StepId>(() => {
    const requested = searchParams.get('step');
    if (requested === 'create' || requested === 'preview' || requested === 'download') return requested;
    return loadCurrentStep() ?? 'create';
  });
  const [dirtyPanels, setDirtyPanels] = useState<Record<string, boolean>>({});
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [importedBundle, setImportedBundle] = useState<ImportedFigmaBundle | null>(null);

  // One-shot: announces a restore at load rather than leaving a permanent note on the page.
   
  // restoredFrom/copy/language captured at first render, not whatever they become later (e.g.
  // after "reset to demo library" clears restoredFrom).
  useEffect(() => {
    if (restoredFrom) {
      toast.info(copy.overview.restored.replace('{when}', new Date(restoredFrom).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US')));
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  }, [language]);

  useEffect(() => {
    saveLibrary(library);
  }, [library]);

  useEffect(() => {
    saveCurrentStep(currentStep);
  }, [currentStep]);

  const checks = useMemo(() => validateVariableSpec(library, language), [library, language]);
  const previewLibrary = importedBundle?.library ?? library;
  const previewChecks = useMemo(() => validateVariableSpec(previewLibrary, language), [previewLibrary, language]);
  const errorCount = useMemo(() => checks.filter((check) => check.severity === 'error').length, [checks]);
  const warningCount = useMemo(() => checks.filter((check) => check.severity === 'warning').length, [checks]);
  const previewErrorCount = useMemo(() => previewChecks.filter((check) => check.severity === 'error').length, [previewChecks]);
  const previewWarningCount = useMemo(() => previewChecks.filter((check) => check.severity === 'warning').length, [previewChecks]);
  const reviewCount = useMemo(() => checks.filter((check) => check.severity === 'review').length, [checks]);
  const unsyncedCount = useMemo(() => Object.values(dirtyPanels).filter(Boolean).length, [dirtyPanels]);

  const handleDirtyChange = useCallback((panelId: string, dirty: boolean) => {
    setDirtyPanels((current) => current[panelId] === dirty ? current : { ...current, [panelId]: dirty });
  }, []);

  const regenerate = useCallback((nextColors: SystemColorInput[], nextFont = fontFamily, nextIcons = iconLibrary) => {
    setLibrary((current) => buildSyncedLibrary(current, nextColors, nextFont, nextIcons));
  }, [fontFamily, iconLibrary]);

  const handleColorsChange = useCallback((nextColors: SystemColorInput[]) => {
    setColors(nextColors);
  }, []);

  const handleGeneratedColors = useCallback((nextColors: SystemColorInput[]) => {
    setColors(nextColors);
    regenerate(nextColors);
  }, [regenerate]);

  const handleFontFamilyChange = useCallback((nextFont: string) => {
    setFontFamily(nextFont);
    regenerate(colors, nextFont, iconLibrary);
  }, [colors, iconLibrary, regenerate]);

  const handleIconLibraryChange = useCallback((nextIcons: IconLibrarySelection) => {
    setIconLibrary(nextIcons);
    regenerate(colors, fontFamily, nextIcons);
  }, [colors, fontFamily, regenerate]);

  const useImportedBundle = useCallback((bundle: ImportedFigmaBundle) => {
    setLibrary(bundle.library);
    setColors(deriveSystemColors(bundle.library));
    setFontFamily(deriveFontFamily(bundle.library));
    setIconLibrary(deriveIconLibrary(bundle.library));
    setImportedBundle(null);
  }, []);

  function resetLibrary(): void {
    if (!window.confirm(copy.overview.confirmReset)) return;
    clearLibrary();
    const fresh = buildSyncedLibrary(sampleLibrary);
    setLibrary(fresh);
    setColors(deriveSystemColors(fresh));
    setFontFamily(deriveFontFamily(fresh));
    setIconLibrary(deriveIconLibrary(fresh));
    setRestoredFrom(null);
  }

  function jumpToStep(step: StepId): void {
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const stepStatuses = useMemo(() => computeStepStatuses(currentStep), [currentStep]);
  const advancedContent = (
    <div className="advanced-workspace">
      <VariablesManager library={library} onLibraryChange={setLibrary} copy={copy} colors={colors} onDirtyChange={handleDirtyChange} />
      <StylesManager library={library} onLibraryChange={setLibrary} copy={copy} onDirtyChange={handleDirtyChange} />
      <BindingsManager library={library} copy={copy} />
      <Disclosure title={copy.validation.title} meta={copy.validation.summary.errors}>
        <SpecValidationPanel checks={checks} copy={copy} library={library} />
      </Disclosure>
      <Disclosure title={copy.disclosure.developerPayloads} meta={copy.disclosure.advanced} onToggle={setPayloadOpen}>
        {payloadOpen ? <PayloadPreview library={library} copy={copy} /> : null}
      </Disclosure>
    </div>
  );

  return (
    <AppShell language={language} copy={copy} onLanguageChange={setLanguage}>
      <div className="workspace-toolbar">
        <StepBar copy={copy} current={currentStep} statuses={stepStatuses} onSelect={jumpToStep} />
        <HealthBar copy={copy} library={library} checks={checks} errors={errorCount} warnings={warningCount} unsynced={unsyncedCount} onJump={jumpToStep} />
      </div>

      {currentStep === 'create' ? (
        <CreateStep
          colors={colors}
          fontFamily={fontFamily}
          iconLibrary={iconLibrary}
          library={library}
          importedBundle={importedBundle}
          copy={copy}
          onColorsChange={handleColorsChange}
          onGenerate={handleGeneratedColors}
          onFontFamilyChange={handleFontFamilyChange}
          onIconLibraryChange={handleIconLibraryChange}
          onContinue={() => jumpToStep('preview')}
          onReset={resetLibrary}
          onBundleLoaded={setImportedBundle}
          onUseImportedBundle={useImportedBundle}
          onKeepCurrentBundle={() => setImportedBundle(null)}
          advancedContent={advancedContent}
        />
      ) : null}

      {currentStep === 'preview' ? (
        <PreviewStep
          library={previewLibrary}
          importedBundle={importedBundle}
          checks={previewChecks}
          copy={copy}
          errors={previewErrorCount}
          warnings={previewWarningCount}
          onBack={() => jumpToStep('create')}
          onContinue={() => jumpToStep('download')}
        />
      ) : null}

      {currentStep === 'download' ? (
        <DownloadStep
          library={library}
          copy={copy}
          errors={errorCount}
          warnings={warningCount}
          reviews={reviewCount}
          onReview={() => jumpToStep('preview')}
          onBack={() => jumpToStep('preview')}
        />
      ) : null}

    </AppShell>
  );
}
