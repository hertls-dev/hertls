import { useEffect, useMemo, useState } from 'react';
import { sampleLibrary } from './domain/sampleLibrary';
import { buildSyncedLibrary } from './lib/syncedLibrary';
import type { TokenLibrary } from './domain/types';
import { AppShell } from './components/AppShell';
import { VariablesManager } from './features/variables/VariablesManager';
import { StylesManager } from './features/styles/StylesManager';
import { BindingsManager } from './features/bindings/BindingsManager';
import { ImportExportPanel } from './features/import-export/ImportExportPanel';
import { PayloadPreview } from './features/preview/PayloadPreview';
import { SpecValidationPanel } from './features/spec-validation/SpecValidationPanel';
import { getCopy, type Language } from './i18n';
import { clearLibrary, loadLibrary, saveLibrary, savedAt } from './lib/persistence';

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

  // Saving on every change rather than on a button: the panels already commit through their own
  // Sync buttons, and a second, different save action is exactly the one a designer forgets.
  useEffect(() => {
    saveLibrary(library);
  }, [library]);

  function resetLibrary(): void {
    clearLibrary();
    setLibrary(buildSyncedLibrary(sampleLibrary));
    setRestoredFrom(null);
  }

  const stats = useMemo(() => {
    const variableCount = library.variables.collections.reduce(
      (total, collection) => total + collection.variables.length,
      0
    );
    const styleCount =
      library.styles.paint.length + library.styles.text.length + library.styles.effect.length + library.styles.grid.length;
    return {
      collections: library.variables.collections.length,
      variables: variableCount,
      styles: styleCount,
      bindings: library.bindings.length
    };
  }, [library]);

  return (
    <AppShell language={language} copy={copy} onLanguageChange={setLanguage}>
      <section id="overview" className="hero">
        <div>
          <p className="eyebrow">{copy.overview.eyebrow}</p>
          <h2>{copy.overview.title}</h2>
          <p>{copy.overview.description}</p>
        </div>
        <div className="hero-card">
          <strong>{stats.collections}</strong>
          <span>{copy.overview.stats.collections}</span>
          <strong>{stats.variables}</strong>
          <span>{copy.overview.stats.variables}</span>
          <strong>{stats.styles}</strong>
          <span>{copy.overview.stats.styles}</span>
          <strong>{stats.bindings}</strong>
          <span>{copy.overview.stats.bindings}</span>
        </div>
      </section>

      {/*
        Said once, where the work is, rather than left for a designer to discover by noticing
        their old values: a restore is only reassuring if you know it happened, and only safe
        if getting back to a clean library is one obvious click.
      */}
      {restoredFrom ? (
        <div className="restore-bar" role="status">
          <span>{copy.overview.restored.replace('{when}', new Date(restoredFrom).toLocaleString())}</span>
          <button type="button" onClick={resetLibrary}>
            {copy.overview.reset}
          </button>
        </div>
      ) : null}

      <div className="flow-strip" aria-label="Workflow">
        {copy.overview.flow.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>

      <div id="variables">
        <VariablesManager library={library} onLibraryChange={setLibrary} copy={copy} />
      </div>
      <div id="styles">
        <StylesManager library={library} onLibraryChange={setLibrary} copy={copy} />
      </div>
      <div id="bindings">
        <BindingsManager library={library} copy={copy} />
      </div>
      <div id="import-export">
        <ImportExportPanel library={library} copy={copy} />
      </div>
      <div id="spec-gate">
        <SpecValidationPanel library={library} language={language} copy={copy} />
      </div>
      <div id="payloads">
        <PayloadPreview library={library} copy={copy} />
      </div>
    </AppShell>
  );
}
