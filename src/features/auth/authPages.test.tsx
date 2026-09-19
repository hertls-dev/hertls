import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ActivatePage } from './ActivatePage';
import { LoginPage } from './LoginPage';
import { AccountPage } from './AccountPage';
import { AdminPage } from '../admin/AdminPage';
import { AuthProvider } from '../../lib/auth/AuthProvider';
import { LanguageProvider } from '../../lib/language';
import { getCopy } from '../../i18n';

/**
 * The three pages a person can reach with no workspace around them. Rendering them is most of the
 * value here: a control imported under the wrong name, or a page that reads an account before one
 * exists, fails at the first paint and nowhere earlier — type checking cannot see either.
 */
function paint(node: React.ReactNode, route = '/'): string {
  return renderToString(
    <MemoryRouter initialEntries={[route]}>
      <LanguageProvider>
        <AuthProvider>{node}</AuthProvider>
      </LanguageProvider>
    </MemoryRouter>
  );
}

const en = getCopy('en');
const zh = getCopy('zh');

describe('activation', () => {
  it('opens on the code, in whichever language the app is in', () => {
    expect(paint(<ActivatePage copy={en} language="en" />, '/activate')).toContain(en.auth.activate.title);
    expect(paint(<ActivatePage copy={zh} language="zh" />, '/activate')).toContain(zh.auth.activate.title);
  });

  it('draws sixteen slots, so a card can be copied group by group', () => {
    const html = paint(<ActivatePage copy={en} language="en" />, '/activate');
    expect((html.match(/data-slot="input-otp-slot"/g) ?? []).length).toBe(16);
  });

  it('offers the way back out to both people who land here without a code', () => {
    const html = paint(<ActivatePage copy={en} language="en" />, '/activate');
    expect(html).toContain(en.auth.activate.haveAccount);
    expect(html).toContain(en.auth.activate.noCode);
  });
});

describe('the mark', () => {
  const html = paint(<ActivatePage copy={en} language="en" />, '/activate');

  it('is the logo rather than a letter on a coloured tile', () => {
    expect(html).toContain('viewBox="0 0 400 400"');
    expect(html).not.toMatch(/class="brand-mark"[^>]*>\s*H\s*</);
  });

  it('carries its own artwork, so the header does not wait on a request for it', () => {
    // Both brand colours present means the paths came with it rather than being fetched.
    expect(html).toContain('#8ECF65');
    expect(html).toContain('#EC5F41');
  });

  it('is decorative, because the link around it already says where it goes', () => {
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });
});

describe('sign in', () => {
  it('says what registering is worth only when the export gate sent the person here', () => {
    expect(paint(<LoginPage copy={en} language="en" />, '/login?from=export')).toContain(en.auth.login.exportNotice);
    expect(paint(<LoginPage copy={en} language="en" />, '/login')).not.toContain(en.auth.login.exportNotice);
  });

  it('shows activation beside registration rather than below it', () => {
    const html = paint(<LoginPage copy={en} language="en" />, '/login');
    expect(html).toContain(en.auth.login.noAccount);
    expect(html).toContain(en.auth.login.haveCode);
  });
});

describe('card admin', () => {
  it('renders nothing for a visitor whose role has not arrived, rather than a screen of dead controls', () => {
    // It redirects once loading settles — to sign-in for a stranger, to their own account for a
    // signed-in user who is not the operator.
    expect(paint(<AdminPage copy={en} language="en" />, '/admin')).toBe('');
  });
});

describe('account', () => {
  it('renders nothing rather than guessing, while the account is still unknown', () => {
    // It redirects to sign-in once loading settles. What must not happen is a flash of an empty
    // entitlement card built from an account that has not arrived.
    expect(paint(<AccountPage copy={en} language="en" />, '/account')).toBe('');
  });
});
