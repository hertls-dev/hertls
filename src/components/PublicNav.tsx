import { Link } from 'react-router-dom';
import { Bell, Languages } from 'lucide-react';
import type { AppCopy } from '../i18n';
import { BrandMark } from './BrandMark';
import { AccountMenu } from './AccountMenu';
import { useLanguage } from '../lib/language';
import { useAuth } from '../lib/auth/AuthProvider';

/**
 * The bar above the two pages a person can land on before there is any work to lose: the home
 * page and the import page. The workspace keeps its own header, which carries step state this
 * one has no business showing.
 */
export function PublicNav({ copy }: { copy: AppCopy }) {
  const { language, setLanguage } = useLanguage();
  const { snapshot } = useAuth();
  const nextLanguage = language === 'en' ? 'zh' : 'en';

  return (
    <header className="landing__navbar motion-group" data-motion-group="slide-down">
      <Link className="landing__brand" to="/" aria-label={copy.sidebar.title}>
        <BrandMark />
        <strong>Hertls</strong>
      </Link>
      <div className="landing__nav-actions motion-group" data-motion-group="slide-down">
        <div className="landing__icon-group">
          <span className="landing__icon-button">
            <Bell size={16} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <button
            className="landing__icon-button"
            type="button"
            aria-label={`${copy.language.label}: ${language === 'en' ? copy.language.english : copy.language.chinese}`}
            onClick={() => setLanguage(nextLanguage)}
          >
            <Languages size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
        {snapshot ? (
          <AccountMenu copy={copy} />
        ) : (
          <>
            <Link className="landing__nav-button landing__nav-button--outline" to="/login">
              {copy.auth.nav.signIn}
            </Link>
            <Link className="landing__nav-button landing__nav-button--primary" to="/login">
              {copy.landing.login}
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
