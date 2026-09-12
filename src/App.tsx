import { useMemo, useState } from 'react';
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

export default function App() {
  // Seed with the library a designer ends up with after pressing every sync button. The raw
  // starter is a stub whose styles and bindings point at tokens the panels have yet to create,
  // so shipping it as the initial state meant the Spec Gate opened on 41 self-inflicted errors.
  const [library, setLibrary] = useState<TokenLibrary>(() => buildSyncedLibrary(sampleLibrary));
  const [language, setLanguage] = useState<Language>('en');
  // The setup panels seed their editable state from the library on mount. A sync must not
  // disturb that state, but an import replaces the library wholesale, so the panels have to
  // re-seed — remounting them on this counter is the narrowest way to say "only on import".
  const [importGeneration, setImportGeneration] = useState(0);
  const copy = getCopy(language);

  function handleImport(imported: TokenLibrary): void {
    setLibrary(imported);
    setImportGeneration((generation) => generation + 1);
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

      <div className="flow-strip" aria-label="Workflow">
        {copy.overview.flow.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>

      <div id="variables">
        <VariablesManager key={importGeneration} library={library} onLibraryChange={setLibrary} copy={copy} />
      </div>
      <div id="styles">
        <StylesManager library={library} copy={copy} />
      </div>
      <div id="bindings">
        <BindingsManager library={library} copy={copy} />
      </div>
      <div id="import-export">
        <ImportExportPanel library={library} onImport={handleImport} copy={copy} />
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
