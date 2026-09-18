import { createContext, use, useMemo, useState, type ReactNode } from 'react';
import { getCopy, type AppCopy, type Language } from '../i18n';

interface LanguageContextValue {
  language: Language;
  copy: AppCopy;
  setLanguage: (language: Language) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

/**
 * The language used to live in `App`, which was fine while `App` was the whole product. The
 * activation and account pages render outside it and need the same switch, so it moves up to the
 * one place both sides can reach.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');
  const value = useMemo(() => ({ language, copy: getCopy(language), setLanguage }), [language]);
  return <LanguageContext value={value}>{children}</LanguageContext>;
}

export function useLanguage(): LanguageContextValue {
  const value = use(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}
