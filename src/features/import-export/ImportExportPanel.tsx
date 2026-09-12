import type { ChangeEvent } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import {
  createBindingsPluginPayload,
  createCombinedPluginPayload,
  createPortableDesignTokenExport,
  createRestVariablesPayload,
  createStylesPluginPayload,
  createVariablesPluginPayload
} from '../../lib/payloads';
import { downloadJson, downloadJsonFiles } from '../../lib/download';
import { createFigmaExportFiles } from '../../lib/figmaDtcg';
import { SectionCard } from '../../shared/ui/SectionCard';

interface ImportExportPanelProps {
  library: TokenLibrary;
  onImport: (library: TokenLibrary) => void;
  copy: AppCopy;
}

function isTokenLibrary(value: unknown): value is TokenLibrary {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<TokenLibrary>;
  return Boolean(candidate.meta && candidate.variables && candidate.styles && Array.isArray(candidate.bindings));
}

export function ImportExportPanel({ library, onImport, copy }: ImportExportPanelProps) {
  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const parsed = JSON.parse(await file.text()) as unknown;
    if (!isTokenLibrary(parsed)) {
      window.alert(copy.importExport.invalidJson);
      return;
    }
    onImport(parsed);
  }

  return (
    <SectionCard title={copy.importExport.title} description={copy.importExport.description}>
      <div className="button-grid">
        <button type="button" onClick={() => downloadJson('variables.plugin-payload.json', createVariablesPluginPayload(library))}>
          {copy.importExport.actions.variables}
        </button>
        <button type="button" onClick={() => downloadJson('styles.plugin-payload.json', createStylesPluginPayload(library))}>
          {copy.importExport.actions.styles}
        </button>
        <button type="button" onClick={() => downloadJson('bindings.plugin-payload.json', createBindingsPluginPayload(library))}>
          {copy.importExport.actions.bindings}
        </button>
        <button type="button" onClick={() => downloadJson('create-all.plugin-payload.json', createCombinedPluginPayload(library))}>
          {copy.importExport.actions.createAll}
        </button>
        <button type="button" onClick={() => downloadJson('variables.rest-draft.json', createRestVariablesPayload(library))}>
          {copy.importExport.actions.restDraft}
        </button>
        <button type="button" onClick={() => downloadJson('portable-design-tokens.json', createPortableDesignTokenExport(library))}>
          {copy.importExport.actions.portableTokens}
        </button>
        <button type="button" onClick={() => void downloadJsonFiles(createFigmaExportFiles(library))}>
          {copy.importExport.actions.figmaDtcg}
        </button>
        <label className="file-button">
          {copy.importExport.actions.importLibrary}
          <input accept="application/json" type="file" onChange={handleImport} />
        </label>
      </div>
    </SectionCard>
  );
}
