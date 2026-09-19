import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { AppCopy, Language } from '../i18n';
import { AccountMenu } from './AccountMenu';
import { ExpiryBanner } from './ExpiryBanner';
import { BrandMark } from './BrandMark';
import { LanguageSwitch } from './LanguageSwitch';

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
          {/* Home, not an anchor back to this page: "/" is a real page now, and the mark is the
              way back out of the workspace. */}
          <Link className="site-header__brand" to="/" aria-label={copy.sidebar.title}>
            <BrandMark />
            <span>
              <strong>Hertls</strong>
              <small>{copy.sidebar.description}</small>
            </span>
          </Link>

          <LanguageSwitch language={language} copy={copy} onLanguageChange={onLanguageChange} />

            <AccountMenu copy={copy} />
        </header>
        <main id="main-workspace" className="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </>
  );
}
