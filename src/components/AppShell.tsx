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
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-mark">FS</div>
        <h1>{copy.sidebar.title}</h1>
        <p>{copy.sidebar.description}</p>

        <div className="language-switch" aria-label={copy.language.label}>
          <span>{copy.language.label}</span>
          <button
            type="button"
            className={language === 'en' ? 'language-switch__button language-switch__button--active' : 'language-switch__button'}
            onClick={() => onLanguageChange('en')}
          >
            {copy.language.english}
          </button>
          <button
            type="button"
            className={language === 'zh' ? 'language-switch__button language-switch__button--active' : 'language-switch__button'}
            onClick={() => onLanguageChange('zh')}
          >
            {copy.language.chinese}
          </button>
        </div>

        <nav aria-label="Primary">
          <a href="#brand">{copy.sidebar.nav.brand}</a>
          <a href="#system">{copy.sidebar.nav.system}</a>
          <a href="#check">{copy.sidebar.nav.check}</a>
          <a href="#export">{copy.sidebar.nav.export}</a>
        </nav>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
