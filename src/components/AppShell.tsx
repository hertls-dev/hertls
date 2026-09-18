import type { ReactNode } from 'react';
import { Tabs as TabsPrimitive } from 'radix-ui';
import type { AppCopy, Language } from '../i18n';
import { AccountMenu } from './AccountMenu';
import { ExpiryBanner } from './ExpiryBanner';

interface AppShellProps {
  children: ReactNode;
  language: Language;
  copy: AppCopy;
  onLanguageChange: (language: Language) => void;
}

export function AppShell({ children, language, copy, onLanguageChange }: AppShellProps) {
  return (
    <>
      <a className="skip-link" href="#main-workspace">
        {copy.accessibility.skipToContent}
      </a>
      <div className="app-shell">
        <ExpiryBanner copy={copy} />
        <header className="site-header">
          <a className="site-header__brand" href="#main-workspace" aria-label={copy.sidebar.title}>
            <span className="brand-mark" aria-hidden="true">H</span>
            <span>
              <strong>Hertls</strong>
              <small>{copy.sidebar.description}</small>
            </span>
          </a>

          <TabsPrimitive.Root value={language} onValueChange={(value) => onLanguageChange(value as Language)}>
            <div className="language-switch">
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

            <AccountMenu copy={copy} />
        </header>
        <main id="main-workspace" className="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </>
  );
}
