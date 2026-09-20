import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { sampleLibrary } from './domain/sampleLibrary';
import { buildSyncedLibrary } from './lib/syncedLibrary';
import type { TokenLibrary } from './domain/types';
import { AppShell } from './components/AppShell';
import { StepBar, computeStepStatuses } from './components/StepBar';
import { HealthBar } from './components/HealthBar';
import { BrandCreatePage } from './features/workflow/BrandCreatePage';
import { PreviewStep } from './features/workflow/PreviewStep';
import { DownloadStep } from './features/workflow/DownloadStep';
import { deriveSystemColors, type SystemColorInput } from './features/variables/ColorRampGenerator';
import { deriveFontFamily } from './features/variables/FontFamilyEditor';
import { deriveIconLibrary } from './features/variables/IconLibraryEditor';
import type { IconLibrarySelection } from './features/variables/IconLibraryEditor';
import { useSearchParams } from 'react-router-dom';
import { useLanguage } from './lib/language';
import { loadLibrary, saveLibrary, savedAt } from './lib/persistence';
import { validateVariableSpec } from './lib/variableSpecRules';
import { loadCurrentStep, saveCurrentStep, type StepId } from './lib/uiState';

export default function App() {
  const [restored] = useState(() => loadLibrary());
  const [library, setLibrary] = useState<TokenLibrary>(() => restored ?? buildSyncedLibrary(sampleLibrary));
  const { language, copy, setLanguage } = useLanguage();
  const [restoreAnnouncement] = useState(() => {
    const when = restored ? savedAt() : null;
    return when ? copy.overview.restored.replace('{when}', new Date(when).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US')) : null;
  });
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
  // One-shot: announces a restore at load rather than leaving a permanent note on the page.
  useEffect(() => {
    if (restoreAnnouncement) toast.info(restoreAnnouncement);
  }, [restoreAnnouncement]);

  useEffect(() => {
    saveLibrary(library);
  }, [library]);

  useEffect(() => {
    saveCurrentStep(currentStep);
  }, [currentStep]);

  const checks = useMemo(() => validateVariableSpec(library, language), [library, language]);
  const errorCount = useMemo(() => checks.filter((check) => check.severity === 'error').length, [checks]);
  const warningCount = useMemo(() => checks.filter((check) => check.severity === 'warning').length, [checks]);
  const reviewCount = useMemo(() => checks.filter((check) => check.severity === 'review').length, [checks]);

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

  const handleFontFamilyChange = useCallback((nextFontFamily: string) => {
    setFontFamily(nextFontFamily);
    regenerate(colors, nextFontFamily, iconLibrary);
  }, [colors, iconLibrary, regenerate]);

  const handleIconLibraryChange = useCallback((nextIconLibrary: IconLibrarySelection) => {
    setIconLibrary(nextIconLibrary);
    regenerate(colors, fontFamily, nextIconLibrary);
  }, [colors, fontFamily, regenerate]);

  const resetCreate = useCallback(() => {
    const nextLibrary = buildSyncedLibrary(sampleLibrary);
    setLibrary(nextLibrary);
    setColors(deriveSystemColors(nextLibrary));
    setFontFamily(deriveFontFamily(nextLibrary));
    setIconLibrary(deriveIconLibrary(nextLibrary));
  }, []);

  function jumpToStep(step: StepId): void {
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const stepStatuses = useMemo(() => computeStepStatuses(currentStep), [currentStep]);

  if (currentStep === 'create') {
    return (
      <BrandCreatePage
        colors={colors}
        fontFamily={fontFamily}
        iconLibrary={iconLibrary}
        copy={copy}
        onColorsChange={handleColorsChange}
        onGenerate={handleGeneratedColors}
        onFontFamilyChange={handleFontFamilyChange}
        onIconLibraryChange={handleIconLibraryChange}
        onReset={resetCreate}
        onNext={() => jumpToStep('preview')}
      />
    );
  }

  return (
    <AppShell language={language} copy={copy} onLanguageChange={setLanguage}>
      <div className="workspace-toolbar">
        <StepBar copy={copy} current={currentStep} statuses={stepStatuses} onSelect={jumpToStep} />
        <HealthBar copy={copy} library={library} checks={checks} errors={errorCount} warnings={warningCount} unsynced={0} onJump={jumpToStep} />
      </div>

      {currentStep === 'preview' ? (
        <PreviewStep
          library={library}
          checks={checks}
          copy={copy}
          errors={errorCount}
          warnings={warningCount}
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
