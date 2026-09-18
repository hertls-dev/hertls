import type { AppCopy } from '../../i18n';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

import { DEFAULT_FONT_FAMILY, FONT_FAMILY_GROUPS, FONT_FAMILY_OPTIONS, FONT_FAMILY_VARIABLE } from '../../lib/fontFamilies';

/** Moved to `src/lib/fontFamilies.ts`; re-exported so no caller had to move with it. */
export * from '../../lib/fontFamilies';

export function FontFamilyEditor({
  fontFamily,
  onFontFamilyChange,
  copy,
  simplified = false
}: {
  fontFamily: string;
  onFontFamilyChange: (fontFamily: string) => void;
  copy: AppCopy;
  simplified?: boolean;
}) {
  const text = copy.variables.fontFamily;
  const isCustom = !FONT_FAMILY_OPTIONS.includes(fontFamily);

  return (
    <div className="font-family-editor">
      {!simplified ? <p>{text.description}</p> : null}
      <div className="font-family-editor__controls">
        <label>
          <span>{text.label}</span>
          <Select
            value={isCustom ? '__custom__' : fontFamily}
            onValueChange={(value) => onFontFamilyChange(value === '__custom__' ? '' : value)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FONT_FAMILY_GROUPS.map((group) => (
                <SelectGroup key={group.id}>
                  <SelectLabel>{text.groups[group.id]}</SelectLabel>
                  {group.families.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
              <SelectItem value="__custom__">{text.custom}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {simplified && isCustom ? (
          <label>
            <span>{text.nameLabel}</span>
            <input
              value={fontFamily}
              placeholder={DEFAULT_FONT_FAMILY}
              onChange={(event) => onFontFamilyChange(event.target.value)}
            />
          </label>
        ) : null}
      </div>
      <p className="font-family-editor__preview" style={{ fontFamily: `${fontFamily || DEFAULT_FONT_FAMILY}, sans-serif` }}>
        {text.preview}
      </p>
      {!simplified ? (
        <p className="font-family-editor__note">
          <code>{FONT_FAMILY_VARIABLE}</code> · {text.note}
        </p>
      ) : null}
    </div>
  );
}
