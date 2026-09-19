import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { AppCopy } from '../../i18n';
import { BrandMark } from '../../components/BrandMark';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { useLanguage } from '../../lib/language';

interface AuthLayoutProps {
  copy: AppCopy;
  title: string;
  eyebrow?: string;
  tone?: 'default' | 'success';
  onBack?: () => void;
  children: ReactNode;
}

/**
 * One column, one heading, one decision. The three auth pages are the only screens in the app a
 * person reaches without a workspace around them, and the shell is kept this bare on purpose:
 * everything here is a step between wanting the product and having it.
 */
export function AuthLayout({ copy, title, eyebrow, tone = 'default', onBack, children }: AuthLayoutProps) {
  const { language, setLanguage } = useLanguage();

  return (
    <main className={`auth-page auth-page--${tone}`} id="main-workspace" tabIndex={-1}>
      <div className="auth-page__card">
        <div className="auth-page__topbar">
          <Link className="auth-page__brand" to="/" aria-label={copy.sidebar.title}>
            <BrandMark />
            <strong>Hertls</strong>
          </Link>
          <LanguageSwitch language={language} copy={copy} onLanguageChange={setLanguage} compact />
        </div>

        {onBack ? (
          <Button type="button" variant="ghost" size="sm" className="auth-page__back" onClick={onBack}>
            {copy.auth.shared.back}
          </Button>
        ) : null}

        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}
