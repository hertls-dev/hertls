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
          <a href="#overview">{copy.sidebar.nav.overview}</a>
          <a href="#variables">{copy.sidebar.nav.variables}</a>
          <a href="#styles">{copy.sidebar.nav.styles}</a>
          <a href="#bindings">{copy.sidebar.nav.bindings}</a>
          <a href="#import-export">{copy.sidebar.nav.importExport}</a>
          <a href="#spec-gate">{copy.sidebar.nav.specGate}</a>
          <a href="#payloads">{copy.sidebar.nav.payloads}</a>
        </nav>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
