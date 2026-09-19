import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { getCopy } from '../i18n';
import { AuthProvider } from '../lib/auth/AuthProvider';
import { LanguageProvider } from '../lib/language';
import { AppShell } from './AppShell';
import { AuthLayout } from '../features/auth/AuthLayout';

describe('language switch surfaces', () => {
  it('marks the active language in the main shell', () => {
    const copy = getCopy('zh');
    const html = renderToString(
      <MemoryRouter>
        <AuthProvider>
          <AppShell language="zh" copy={copy} onLanguageChange={() => {}}>
            <p>workspace</p>
          </AppShell>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(html).toContain(copy.language.label);
    expect(html).toContain('language-switch__button--active');
    expect(html).toContain(copy.sidebar.description);
  });

  it('keeps a compact switch on standalone auth pages', () => {
    const copy = getCopy('en');
    const html = renderToString(
      <MemoryRouter>
        <LanguageProvider>
          <AuthLayout copy={copy} title={copy.auth.login.title}>
            <p>form</p>
          </AuthLayout>
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('language-switch--compact');
    expect(html).toContain(copy.language.english);
    expect(html).toContain(copy.language.chinese);
  });
});
