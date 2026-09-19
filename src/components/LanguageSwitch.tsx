import { Tabs as TabsPrimitive } from 'radix-ui';
import type { AppCopy, Language } from '../i18n';

interface LanguageSwitchProps {
  language: Language;
  copy: AppCopy;
  onLanguageChange: (language: Language) => void;
  compact?: boolean;
}

export function LanguageSwitch({ language, copy, onLanguageChange, compact = false }: LanguageSwitchProps) {
  return (
    <TabsPrimitive.Root value={language} onValueChange={(value) => onLanguageChange(value as Language)}>
      <div className={compact ? 'language-switch language-switch--compact' : 'language-switch'}>
        <span>{copy.language.label}</span>
        <TabsPrimitive.List className="language-switch__options" aria-label={copy.language.label}>
          <TabsPrimitive.Trigger
            value="en"
            className={language === 'en' ? 'language-switch__button language-switch__button--active' : 'language-switch__button'}
          >
            {copy.language.english}
          </TabsPrimitive.Trigger>
          <TabsPrimitive.Trigger
            value="zh"
            className={language === 'zh' ? 'language-switch__button language-switch__button--active' : 'language-switch__button'}
          >
            {copy.language.chinese}
          </TabsPrimitive.Trigger>
        </TabsPrimitive.List>
      </div>
    </TabsPrimitive.Root>
  );
}
