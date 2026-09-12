import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import {
  createBindingsPluginPayload,
  createCombinedPluginPayload,
  createRestVariablesPayload,
  createStylesPluginPayload,
  createVariablesPluginPayload
} from '../../lib/payloads';
import { SectionCard } from '../../shared/ui/SectionCard';
import { CodePreview } from './CodePreview';

export function PayloadPreview({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  return (
    <div className="payload-stack">
      <SectionCard title={copy.payloads.variables.title} description={copy.payloads.variables.description}>
        <CodePreview value={createVariablesPluginPayload(library)} />
      </SectionCard>
      <SectionCard title={copy.payloads.styles.title} description={copy.payloads.styles.description}>
        <CodePreview value={createStylesPluginPayload(library)} />
      </SectionCard>
      <SectionCard title={copy.payloads.bindings.title} description={copy.payloads.bindings.description}>
        <CodePreview value={createBindingsPluginPayload(library)} />
      </SectionCard>
      <SectionCard title={copy.payloads.createAll.title} description={copy.payloads.createAll.description}>
        <CodePreview value={createCombinedPluginPayload(library)} />
      </SectionCard>
      <SectionCard title={copy.payloads.restDraft.title} description={copy.payloads.restDraft.description}>
        <CodePreview value={createRestVariablesPayload(library)} />
      </SectionCard>
    </div>
  );
}
