import { useMemo, useState } from 'react';
import type { TokenLibrary } from '../../domain/types';
import { asNumber, findVariableValue } from '../../lib/derive';
import type { AppCopy } from '../../i18n';
import { Button } from '@/components/ui/button';

export const PRIMITIVE_GROUPS = [
  {
    id: 'space',
    tokens: [
      ['space/0', 0],
      ['space/1', 4],
      ['space/2', 8],
      ['space/3', 12],
      ['space/4', 16],
      ['space/5', 20],
      ['space/6', 24],
      ['space/8', 32],
      ['space/10', 40],
      ['space/12', 48],
      ['space/16', 64]
    ]
  },
  {
    id: 'size',
    tokens: [
      ['size/icon-sm', 16],
      ['size/icon-md', 20],
      ['size/icon-lg', 24],
      ['size/control-sm', 32],
      ['size/control-md', 40],
      ['size/control-lg', 48],
      // A switch is the one control whose track, height and thumb are three separate numbers
      // rather than one control height, so the geometry needs primitives of its own.
      ['size/toggle-track-md', 44],
      ['size/toggle-track-sm', 32],
      ['size/toggle-height-md', 24],
      ['size/toggle-height-sm', 16],
      ['size/toggle-thumb-md', 20],
      ['size/toggle-thumb-sm', 12],
      ['size/toggle-inset', 2]
    ]
  },
  {
    id: 'radius',
    tokens: [
      ['radius/none', 0],
      ['radius/xs', 2],
      ['radius/sm', 4],
      ['radius/md', 8],
      ['radius/lg', 12],
      ['radius/xl', 16],
      ['radius/2xl', 24],
      ['radius/full', 9999]
    ]
  },
  {
    id: 'border',
    tokens: [
      ['border-width/none', 0],
      ['border-width/hairline', 0.5],
      ['border-width/subtle', 1],
      ['border-width/default', 1.5],
      ['border-width/strong', 2],
      ['border-width/focus', 3],
      ['border-width/heavy', 4]
    ]
  },
  {
    id: 'fontSize',
    tokens: [
      ['font-size/xs', 12],
      ['font-size/sm', 14],
      ['font-size/md', 16],
      ['font-size/lg', 20],
      ['font-size/xl', 24],
      ['font-size/2xl', 32],
      ['font-size/3xl', 40],
      ['font-size/4xl', 48],
      ['font-size/5xl', 60],
      ['font-size/display', 72]
    ]
  },
  {
    id: 'lineHeight',
    tokens: [
      ['line-height/xs', 16, 'font-size/xs'],
      ['line-height/sm', 20, 'font-size/sm'],
      ['line-height/md', 24, 'font-size/md'],
      ['line-height/lg', 28, 'font-size/lg'],
      ['line-height/xl', 32, 'font-size/xl'],
      ['line-height/2xl', 40, 'font-size/2xl'],
      ['line-height/3xl', 48, 'font-size/3xl'],
      ['line-height/4xl', 56, 'font-size/4xl'],
      ['line-height/5xl', 68, 'font-size/5xl'],
      ['line-height/display', 80, 'font-size/display']
    ]
  },
  {
    id: 'opacity',
    // A ten-step ramp, numbered by position like the colour ramps rather than named for a state:
    // disabled, hover and pressed are roles, and roles belong in Semantic. Steps crowd together at
    // the transparent end, where a 4% difference is the whole difference between a hover wash and
    // a pressed one, and spread out past halfway, where the eye stops resolving small changes.
    tokens: [
      ['opacity/1', 0.04],
      ['opacity/2', 0.08],
      ['opacity/3', 0.12],
      ['opacity/4', 0.16],
      ['opacity/5', 0.24],
      ['opacity/6', 0.32],
      ['opacity/7', 0.4],
      ['opacity/8', 0.56],
      ['opacity/9', 0.72],
      ['opacity/10', 0.88]
    ]
  },
  {
    id: 'blur',
    tokens: [
      ['blur/none', 0],
      ['blur/sm', 6],
      ['blur/md', 10],
      ['blur/lg', 20],
      ['blur/xl', 32]
    ]
  },
  {
    id: 'elevation',
    tokens: [
      ['elevation/0', 0],
      ['elevation/1', 1],
      ['elevation/2', 2],
      ['elevation/3', 3],
      ['elevation/4', 4]
    ]
  }
] as const;

type PrimitiveGroupId = (typeof PRIMITIVE_GROUPS)[number]['id'];

export interface PrimitiveNumberToken {
  name: string;
  value: number;
  bindTo?: string;
}

export interface PrimitiveNumberGroup {
  id: PrimitiveGroupId;
  tokens: PrimitiveNumberToken[];
}

function toCssVariable(name: string): string {
  return `var(--${name.replace(/\//g, '-')})`;
}

function getLineHeightForFontSize(fontSizeName: string, fontSizeValue: number): number {
  // Leading tightens as the type grows: 1.5 is comfortable for a paragraph and cavernous on a
  // 72px display line, where the letterforms already carry the rhythm.
  const ratioBySize: Record<string, number> = {
    xs: 1.33,
    sm: 1.43,
    md: 1.5,
    lg: 1.4,
    xl: 1.33,
    '2xl': 1.25,
    '3xl': 1.2,
    '4xl': 1.17,
    '5xl': 1.13,
    display: 1.11
  };
  const nameParts = fontSizeName.split('/');
  const size = nameParts[nameParts.length - 1] ?? 'md';
  const ratio = ratioBySize[size] ?? 1.4;

  return Math.round(fontSizeValue * ratio);
}

export function derivePrimitiveGroups(library: TokenLibrary): PrimitiveNumberGroup[] {
  return createInitialPrimitiveGroups().map((group) => ({
    ...group,
    tokens: group.tokens.map((token) => {
      const value = asNumber(findVariableValue(library, 'SCALE', token.name));
      return value === undefined ? token : { ...token, value };
    })
  }));
}

export function createInitialPrimitiveGroups(): PrimitiveNumberGroup[] {
  return PRIMITIVE_GROUPS.map((group) => ({
    id: group.id,
    tokens: group.tokens.map(([name, value, bindTo]) => ({ name, value, bindTo }))
  }));
}

export function PrimitiveValueEditor({
  groups,
  onGroupsChange,
  copy
}: {
  groups: PrimitiveNumberGroup[];
  onGroupsChange: (groups: PrimitiveNumberGroup[]) => void;
  copy: AppCopy;
}) {
  const [copied, setCopied] = useState(false);

  const output = useMemo(
    () =>
      JSON.stringify(
        groups.map((group) => ({
          group: group.id,
          variables: group.tokens.map((token) => ({
            name: token.name,
            type: 'FLOAT',
            value: token.value,
            mode: 'Value',
            bindTo: token.bindTo,
            codeSyntax: toCssVariable(token.name)
          }))
        })),
        null,
        2
      ),
    [groups]
  );

  function updateToken(groupId: PrimitiveGroupId, tokenName: string, value: string): void {
    const numericValue = Number(value);
    onGroupsChange(
      groups.map((group) => {
        if (group.id === groupId) {
          return {
            ...group,
            tokens: group.tokens.map((token) => (token.name === tokenName ? { ...token, value: numericValue } : token))
          };
        }

        if (groupId === 'fontSize' && group.id === 'lineHeight') {
          return {
            ...group,
            tokens: group.tokens.map((token) =>
              token.bindTo === tokenName ? { ...token, value: getLineHeightForFontSize(tokenName, numericValue) } : token
            )
          };
        }

        return group;
      })
    );
  }

  async function copyOutput(): Promise<void> {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="primitive-value-editor">
      <div className="ramp-generator__header">
        <div>
          <h3>{copy.variables.primitives.valuesTitle}</h3>
          <p>{copy.variables.primitives.valuesDescription}</p>
        </div>
        <Button type="button" onClick={copyOutput}>
          {copied ? copy.variables.ramp.copied : copy.variables.ramp.copyJson}
        </Button>
      </div>

      <div className="primitive-group-grid">
        {groups.map((group) => (
          <article key={group.id} className="primitive-group-card">
            <div>
              <h4>{copy.variables.primitives.groups[group.id]}</h4>
              <p>{copy.variables.primitives.groupDescriptions[group.id]}</p>
            </div>
            <div className="primitive-token-grid">
              {group.tokens.map((token) => (
                <label key={token.name}>
                  <span>{token.name}</span>
                  <input
                    type="number"
                    step={token.value % 1 === 0 ? 1 : 0.01}
                    value={Number.isNaN(token.value) ? '' : token.value}
                    onChange={(event) => updateToken(group.id, token.name, event.target.value)}
                  />
                  {token.bindTo ? <small>{token.bindTo}</small> : null}
                </label>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
