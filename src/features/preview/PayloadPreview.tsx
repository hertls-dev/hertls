import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import {
  createBindingsPluginPayload,
  createCombinedPluginPayload,
  createRestVariablesPayload,
  createStylesPluginPayload,
  createVariablesPluginPayload
} from '../../lib/payloads';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { CodePreview } from './CodePreview';

export function PayloadPreview({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  return (
    <div className="payload-stack">
      <SectionCard title={copy.payloads.variables.title} description={copy.payloads.variables.description}>
        <Disclosure title={copy.payloads.variables.title}>
          <CodePreview value={createVariablesPluginPayload(library)} />
        </Disclosure>
      </SectionCard>
      <SectionCard title={copy.payloads.styles.title} description={copy.payloads.styles.description}>
        <Disclosure title={copy.payloads.styles.title}>
          <CodePreview value={createStylesPluginPayload(library)} />
        </Disclosure>
      </SectionCard>
      <SectionCard title={copy.payloads.bindings.title} description={copy.payloads.bindings.description}>
        <Disclosure title={copy.payloads.bindings.title}>
          <CodePreview value={createBindingsPluginPayload(library)} />
        </Disclosure>
      </SectionCard>
      <SectionCard title={copy.payloads.createAll.title} description={copy.payloads.createAll.description}>
        <Disclosure title={copy.payloads.createAll.title}>
          <CodePreview value={createCombinedPluginPayload(library)} />
        </Disclosure>
      </SectionCard>
      <SectionCard title={copy.payloads.restDraft.title} description={copy.payloads.restDraft.description}>
        <Disclosure title={copy.payloads.restDraft.title}>
          <CodePreview value={createRestVariablesPayload(library)} />
        </Disclosure>
      </SectionCard>
    </div>
  );
}
