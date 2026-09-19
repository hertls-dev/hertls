import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getCopy, type AppCopy, type Language } from '../i18n';

interface LanguageContextValue {
  language: Language;
  copy: AppCopy;
  setLanguage: (language: Language) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = 'hertls.language';

function isLanguage(value: string | null): value is Language {
  return value === 'en' || value === 'zh';
}

export function resolveInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'en';

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Storage can be blocked in private or embedded contexts. In that case the browser
    // preference is still a better default than failing the app shell.
  }

  const preferences = [window.navigator.language, ...(window.navigator.languages ?? [])].filter(Boolean);
  return preferences.some((candidate) => candidate.toLowerCase().startsWith('zh')) ? 'zh' : 'en';
}

export function syncLanguageToBrowser(language: Language): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  }

  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // The switch should keep working even when persistence is unavailable.
  }
}

/**
 * The language used to live in `App`, which was fine while `App` was the whole product. The
 * activation and account pages render outside it and need the same switch, so it moves up to the
 * one place both sides can reach.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(resolveInitialLanguage);

  useEffect(() => {
    syncLanguageToBrowser(language);
  }, [language]);

  const value = useMemo(() => ({ language, copy: getCopy(language), setLanguage }), [language]);
  return <LanguageContext value={value}>{children}</LanguageContext>;
}

export function useLanguage(): LanguageContextValue {
  const value = use(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}
