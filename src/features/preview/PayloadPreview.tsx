import { useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { downloadJson } from '../../lib/download';
import {
  createBindingsPluginPayload,
  createCombinedPluginPayload,
  createRestVariablesPayload,
  createStylesPluginPayload,
  createVariablesPluginPayload
} from '../../lib/payloads';
import { Disclosure } from '../../shared/ui/Disclosure';
import { SectionCard } from '../../shared/ui/SectionCard';
import { Button } from '@/components/ui/button';
import { CodePreview } from './CodePreview';

/**
 * Each payload is a file the plugin or a backend route consumes, so each one needs a way out
 * of the page. Rendering them as text alone — which is what this did — left hand-selecting a
 * few thousand lines of <pre> as the only route, and the REST draft and the three separate
 * plugin payloads are exactly the ones someone reaches for when the full bundle is too much.
 */
const PAYLOADS = [
  { key: 'variables', filename: 'variables-payload.json', build: createVariablesPluginPayload },
  { key: 'styles', filename: 'styles-payload.json', build: createStylesPluginPayload },
  { key: 'bindings', filename: 'bindings-payload.json', build: createBindingsPluginPayload },
  { key: 'createAll', filename: 'create-all-payload.json', build: createCombinedPluginPayload },
  { key: 'restDraft', filename: 'rest-variables-draft.json', build: createRestVariablesPayload }
] as const;

function PayloadCard({
  library,
  copy,
  payload
}: {
  library: TokenLibrary;
  copy: AppCopy;
  payload: (typeof PAYLOADS)[number];
}) {
  const [copied, setCopied] = useState(false);
  // `<details>` keeps its children mounted whether it is open or not, so rendering the payload
  // text unconditionally put every one of these — the combined payload included — into the DOM
  // on first paint, several megabytes of it. Now that the buttons below are the way out of the
  // page, the text is only built for someone who actually opens the section.
  const [open, setOpen] = useState(false);
  const text = copy.payloads[payload.key];

  async function copyPayload(): Promise<void> {
    await navigator.clipboard.writeText(JSON.stringify(payload.build(library), null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <SectionCard
      title={text.title}
      description={text.description}
      aside={
        <div className="button-grid button-grid--inline">
          <Button type="button" onClick={() => void copyPayload()}>
            {copied ? copy.payloads.copied : copy.payloads.copy}
          </Button>
          <Button type="button" onClick={() => downloadJson(payload.filename, payload.build(library))}>
            {copy.payloads.download}
          </Button>
        </div>
      }
    >
      <Disclosure title={text.title} onToggle={setOpen}>
        {open ? <CodePreview value={payload.build(library)} /> : null}
      </Disclosure>
    </SectionCard>
  );
}

export function PayloadPreview({ library, copy }: { library: TokenLibrary; copy: AppCopy }) {
  return (
    <div className="payload-stack">
      {PAYLOADS.map((payload) => (
        <PayloadCard key={payload.key} library={library} copy={copy} payload={payload} />
      ))}
    </div>
  );
}
