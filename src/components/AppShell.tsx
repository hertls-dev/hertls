import type { ReactNode } from 'react';
import type { AppCopy, Language } from '../i18n';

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
        <header className="site-header">
          <a className="site-header__brand" href="#main-workspace" aria-label={copy.sidebar.title}>
            <span className="brand-mark" aria-hidden="true">H</span>
            <span>
              <strong>Hertls</strong>
              <small>{copy.sidebar.description}</small>
            </span>
          </a>

          <div className="language-switch" role="group" aria-label={copy.language.label}>
            <span>{copy.language.label}</span>
            <div className="language-switch__options">
              <button
                type="button"
                className={language === 'en' ? 'language-switch__button language-switch__button--active' : 'language-switch__button'}
                aria-pressed={language === 'en'}
                onClick={() => onLanguageChange('en')}
              >{copy.language.english}</button>
              <button
                type="button"
                className={language === 'zh' ? 'language-switch__button language-switch__button--active' : 'language-switch__button'}
                aria-pressed={language === 'zh'}
                onClick={() => onLanguageChange('zh')}
              >{copy.language.chinese}</button>
            </div>
          </div>
        </header>
        <main id="main-workspace" className="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </>
  );
}
