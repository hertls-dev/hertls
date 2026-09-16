import { useCallback, useEffect, useMemo, useState } from 'react';
import { sampleLibrary } from './domain/sampleLibrary';
import { buildSyncedLibrary } from './lib/syncedLibrary';
import type { TokenLibrary } from './domain/types';
import { AppShell } from './components/AppShell';
import { StepBar, computeStepStatuses, STEP_ORDER } from './components/StepBar';
import { StepScene } from './components/StepScene';
import { HealthBar } from './components/HealthBar';
import { StepIntro } from './components/StepIntro';
import { Disclosure } from './shared/ui/Disclosure';
import { ColorRampGenerator, deriveSystemColors, type SystemColorInput } from './features/variables/ColorRampGenerator';
import { createColorVariables, updateThemeCollection } from './features/variables/PrimitiveSetupPanel';
import { VariablesManager } from './features/variables/VariablesManager';
import { StylesManager } from './features/styles/StylesManager';
import { BindingsManager } from './features/bindings/BindingsManager';
import { ImportExportPanel } from './features/import-export/ImportExportPanel';
import { ComponentPreview } from './features/preview/ComponentPreview';
import { PayloadPreview } from './features/preview/PayloadPreview';
import { SpecValidationPanel } from './features/spec-validation/SpecValidationPanel';
import { getCopy, type Language } from './i18n';
import { clearLibrary, loadLibrary, saveLibrary, savedAt } from './lib/persistence';
import { validateVariableSpec } from './lib/variableSpecRules';
import { loadCurrentStep, saveCurrentStep, type StepId } from './lib/uiState';

// `meta.updatedAt` is stamped fresh every time a library is built, so two libraries with
// identical content never compare equal by raw JSON — this is the one field "has anything
// actually changed?" has to look past.
function withoutTimestamp(library: TokenLibrary): TokenLibrary {
  return { ...library, meta: { ...library.meta, updatedAt: '' } };
}

export default function App() {
  // A previous session's work first; otherwise the library a designer ends up with after
  // pressing every sync button. The raw starter is a stub whose styles and bindings point at
  // tokens the panels have yet to create, so shipping it as the initial state meant the Spec
  // Gate opened on 41 self-inflicted errors.
  // Read once: the saved library is the largest JSON this app parses, and asking for it twice
  // to answer two questions about the same answer doubles the cost of a cold start.
  const [restored] = useState(() => loadLibrary());
  const [library, setLibrary] = useState<TokenLibrary>(() => restored ?? buildSyncedLibrary(sampleLibrary));
  const [restoredFrom, setRestoredFrom] = useState<string | null>(() => (restored ? savedAt() : null));
  const [language, setLanguage] = useState<Language>('en');
  const copy = getCopy(language);

  // The library a cold start ships, computed once so "has this been edited?" is a comparison
  // rather than a guess. Never blank: a fresh session is this same populated demo library, not
  // an empty form — so there is always something concrete to reset back to.
  const [pristineLibraryJson] = useState(() => JSON.stringify(withoutTimestamp(buildSyncedLibrary(sampleLibrary))));
  const isCustomized = useMemo(
    () => JSON.stringify(withoutTimestamp(library)) !== pristineLibraryJson,
    [library, pristineLibraryJson]
  );
  const [justReset, setJustReset] = useState(false);

  // Lifted out of the primitive-colour editor so the brand step's generator and the system
  // step's manual per-role table are the same draft, not two copies that happen to look alike.
  const [colors, setColors] = useState<SystemColorInput[]>(() => deriveSystemColors(library));

  // The one write the brand step is allowed to make on its own, bypassing the usual "nothing
  // writes until Sync" rule: pressing Generate is the single action Scenario A describes taking
  // the library from ungenerated to exportable, so it has to land immediately, not wait for a
  // second click buried in the system step.
  function generateColorSystem(nextColors: SystemColorInput[]): void {
    setLibrary((current) => updateThemeCollection(current, createColorVariables(nextColors)));
  }

  // Saving on every change rather than on a button: the panels already commit through their own
  // Sync buttons, and a second, different save action is exactly the one a designer forgets.
  useEffect(() => {
    saveLibrary(library);
  }, [library]);

  function resetLibrary(): void {
    if (!window.confirm(copy.overview.confirmReset)) return;
    clearLibrary();
    const fresh = buildSyncedLibrary(sampleLibrary);
    setLibrary(fresh);
    setColors(deriveSystemColors(fresh));
    setRestoredFrom(null);
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 5000);
  }

  // Computed once here rather than inside the Spec Gate panel, because the step bar and the
  // health bar both need the same error/warning counts and neither should re-run ~7,500 checks
  // to get them.
  const checks = useMemo(() => validateVariableSpec(library, language), [library, language]);
  const errorCount = useMemo(() => checks.filter((check) => check.severity === 'error').length, [checks]);
  const warningCount = useMemo(() => checks.filter((check) => check.severity === 'warning').length, [checks]);
  const reviewCount = useMemo(() => checks.filter((check) => check.severity === 'review').length, [checks]);

  // Which setup panels currently hold a draft that differs from the library. Keyed by panel id
  // so several panels can be dirty at once without clobbering each other's flag.
  const [dirtyPanels, setDirtyPanels] = useState<Record<string, boolean>>({});
  const handleDirtyChange = useCallback((panelId: string, dirty: boolean) => {
    setDirtyPanels((current) => {
      // Bail out on an unchanged value rather than spreading a new object: each panel's own
      // effect re-fires whenever this callback's identity changes (it is re-created on every
      // VariablesManager/StylesManager render), and without this guard that turns into an
      // infinite render loop — panel effect fires, state updates, parent re-renders, panel
      // gets a new callback identity, effect fires again.
      if (current[panelId] === dirty) return current;
      return { ...current, [panelId]: dirty };
    });
  }, []);
  const unsyncedCount = useMemo(
    () => Object.values(dirtyPanels).filter((dirty) => dirty).length,
    [dirtyPanels]
  );

  const [currentStep, setCurrentStep] = useState<StepId>(() => loadCurrentStep() ?? 'brand');
  const [payloadOpen, setPayloadOpen] = useState(false);
  useEffect(() => {
    saveCurrentStep(currentStep);
  }, [currentStep]);

  // Scroll-spy over the four top-level steps: whichever section sits closest to the top of the
  // viewport becomes "current". Runs once — the four sections are static for the life of the page.
  useEffect(() => {
    const sections = STEP_ORDER.map((id) => document.getElementById(id)).filter(
      (element): element is HTMLElement => element !== null
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        const topmost = visible.reduce((best, entry) =>
          entry.boundingClientRect.top < best.boundingClientRect.top ? entry : best
        );
        const id = topmost.target.id as StepId;
        if (STEP_ORDER.includes(id)) setCurrentStep(id);
      },
      // Counts a section as "current" once it has cleared the top 15% of the viewport and until
      // it is within 30% of the bottom — a wide enough band that a short step (Check) is not
      // skipped over between two taller ones.
      { rootMargin: '-15% 0px -70% 0px', threshold: [0, 1] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  // Separate from the scroll-spy observer above: this one only ever adds a step to the set, once,
  // the first moment it starts entering the viewport — a one-shot entrance cue, not a live "which
  // step is current" signal, so its timing and its trigger band are deliberately different.
  const [visibleSteps, setVisibleSteps] = useState<Set<StepId>>(() => new Set());
  useEffect(() => {
    const sections = STEP_ORDER.map((id) => document.getElementById(id)).filter(
      (element): element is HTMLElement => element !== null
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id as StepId;
          setVisibleSteps((current) => (current.has(id) ? current : new Set(current).add(id)));
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0 }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const stepStatuses = useMemo(() => computeStepStatuses(currentStep, errorCount), [currentStep, errorCount]);

  function jumpToStep(step: StepId): void {
    document.getElementById(step)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setCurrentStep(step);
  }

  return (
    <AppShell language={language} copy={copy} onLanguageChange={setLanguage}>
      <div className="workspace-toolbar">
        <StepBar copy={copy} current={currentStep} statuses={stepStatuses} onSelect={jumpToStep} />
        <HealthBar
          copy={copy}
          errors={errorCount}
          warnings={warningCount}
          unsynced={unsyncedCount}
          onJump={jumpToStep}
        />
      </div>

      <StepScene id="brand" visible={visibleSteps.has('brand')}>
        <StepIntro
          index="01"
          eyebrow={copy.overview.eyebrow}
          title={copy.overview.title}
          description={copy.overview.description}
        />

        <div className="restore-bar" role="status">
          <span>
            {justReset
              ? copy.overview.justReset
              : restoredFrom
                ? copy.overview.restored.replace('{when}', new Date(restoredFrom).toLocaleString())
                : isCustomized
                  ? copy.overview.status.customized
                  : copy.overview.status.demo}
          </span>
          <button type="button" onClick={resetLibrary}>
            {copy.overview.reset}
          </button>
        </div>

        <ColorRampGenerator colors={colors} onColorsChange={setColors} onGenerate={generateColorSystem} copy={copy} />
      </StepScene>

      <StepScene id="system" visible={visibleSteps.has('system')}>
        <StepIntro
          index="02"
          eyebrow={copy.sections.system.eyebrow}
          title={copy.sections.system.title}
          description={copy.sections.system.description}
        />

        <nav className="section-jump-nav" aria-label={copy.sections.system.navLabel}>
          <a href="#system-variables">{copy.variables.title}</a>
          <a href="#system-styles">{copy.styles.title}</a>
          <a href="#system-bindings">{copy.bindings.title}</a>
        </nav>

        <div id="system-variables" className="workspace-module">
          <VariablesManager
            library={library}
            onLibraryChange={setLibrary}
            copy={copy}
            colors={colors}
            onDirtyChange={handleDirtyChange}
          />
        </div>
        <div id="system-styles" className="workspace-module">
          <StylesManager library={library} onLibraryChange={setLibrary} copy={copy} onDirtyChange={handleDirtyChange} />
        </div>
        <div id="system-bindings" className="workspace-module">
          <BindingsManager library={library} copy={copy} />
        </div>
      </StepScene>

      <StepScene id="check" visible={visibleSteps.has('check')}>
        <StepIntro
          index="03"
          eyebrow={copy.sections.check.eyebrow}
          title={copy.sections.check.title}
          description={copy.sections.check.description}
        />
        <SpecValidationPanel checks={checks} copy={copy} library={library} />
      </StepScene>

      <StepScene id="export" visible={visibleSteps.has('export')}>
        <StepIntro
          index="04"
          eyebrow={copy.sections.export.eyebrow}
          title={copy.sections.export.title}
          description={copy.sections.export.description}
        />
        <nav className="section-jump-nav" aria-label={copy.importExport.navLabel}>
          <a href="#export-deliverables">{copy.importExport.nav.deliverables}</a>
          <a href="#export-preview">{copy.importExport.nav.preview}</a>
          <a href="#export-developer">{copy.importExport.nav.developer}</a>
        </nav>

        <div id="export-deliverables" className="workspace-module">
          <ImportExportPanel
            library={library}
            copy={copy}
            errors={errorCount}
            warnings={warningCount}
            reviews={reviewCount}
            onReview={() => jumpToStep('check')}
          />
        </div>
        <div id="export-preview" className="workspace-module">
          <ComponentPreview library={library} copy={copy} />
        </div>
        <div id="export-developer" className="workspace-module">
          <Disclosure
            title={copy.disclosure.developerPayloads}
            meta={copy.disclosure.advanced}
            onToggle={setPayloadOpen}
          >
            {payloadOpen ? <PayloadPreview library={library} copy={copy} /> : null}
          </Disclosure>
        </div>
      </StepScene>
    </AppShell>
  );
}
