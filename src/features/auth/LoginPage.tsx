import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { AuthLayout } from './AuthLayout';
import { describeAuthError, safeNext } from './messages';
import { useAuth } from '../../lib/auth/AuthProvider';
import type { AppCopy, Language } from '../../i18n';

export function LoginPage({ copy, language }: { copy: AppCopy; language: Language }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { snapshot, login, register, requestPasswordReset } = useAuth();

  const next = safeNext(params.get('next'));
  const fromExport = params.get('from') === 'export';
  const [mode, setMode] = useState<'login' | 'register'>(params.get('mode') === 'register' ? 'register' : 'login');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [remember, setRemember] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const registering = mode === 'register';
  const showDevTestAccount = import.meta.env.DEV && !registering;

  useEffect(() => {
    if (snapshot) navigate(next, { replace: true });
  }, [snapshot, navigate, next]);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (mode === 'register') await register({ username: identifier, password, email: email.trim() || null });
      else await login({ identifier, password, remember });
      navigate(next, { replace: true });
    } catch (failure) {
      setError(describeAuthError(failure, copy));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout copy={copy} title={registering ? copy.auth.login.registerTitle : copy.auth.login.title}>
      {/* Says what registering is worth, at the one moment the person is deciding whether it is
          worth it. The gate sent them here; this is the gate's other half. */}
      {fromExport ? <p className="auth-page__notice">{copy.auth.login.exportNotice}</p> : null}
      {showDevTestAccount ? (
        <aside className="auth-page__dev-account" aria-label={language === 'zh' ? '本地测试账号' : 'Local test account'}>
          <strong>{language === 'zh' ? '本地测试账号' : 'Local test account'}</strong>
          <span>{language === 'zh' ? '账号' : 'Username'}: paytest0927</span>
          <span>{language === 'zh' ? '密码' : 'Password'}: HertlsTest2026</span>
        </aside>
      ) : null}

      <form className="auth-form" onSubmit={submit}>
        <div className="auth-field">
          <Label htmlFor="login-identifier">{registering ? copy.auth.activate.username : copy.auth.login.identifier}</Label>
          <Input
            id="login-identifier"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            autoComplete="username"
            required
            autoFocus
          />
        </div>

        <div className="auth-field">
          <div className="auth-field__row">
            <Label htmlFor="login-password">{copy.auth.login.password}</Label>
            {registering ? null : (
              <button
                type="button"
                className="auth-link"
                onClick={() => {
                  // The same words whatever comes back, because the reply is the same whatever
                  // happened — that is the point of the endpoint, and the UI must not undo it.
                  void requestPasswordReset({ identifier, language }).catch(() => {});
                  setNotice(copy.auth.login.forgotSent);
                }}
              >
                {copy.auth.login.forgot}
              </button>
            )}
          </div>
          <div className="auth-field__adorned">
            <Input
              id="login-password"
              type={revealed ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={registering ? 'new-password' : 'current-password'}
              required
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => setRevealed((current) => !current)}>
              {revealed ? copy.auth.shared.hide : copy.auth.shared.show}
            </Button>
          </div>
        </div>

        {registering ? (
          <div className="auth-field">
            <Label htmlFor="login-email">{copy.auth.activate.email}</Label>
            <Input id="login-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
            {email.trim() === '' ? <p className="auth-field__warning">{copy.auth.activate.emailWarning}</p> : null}
          </div>
        ) : (
          <label className="auth-checkbox">
            <Checkbox checked={remember} onCheckedChange={(state) => setRemember(state === true)} />
            <span>{copy.auth.login.remember}</span>
          </label>
        )}

        {/* Deliberately one message for a wrong name and a wrong password. Saying which was wrong
            turns this form into a way of asking whether an account exists. */}
        {error ? (
          <p className="auth-page__error" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="auth-page__notice" role="status">
            {notice}
          </p>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? copy.auth.shared.working : registering ? copy.auth.login.registerSubmit : copy.auth.login.submit}
        </Button>
      </form>

      <div className="auth-page__divider" aria-hidden="true">
        <span>{copy.auth.shared.or}</span>
      </div>

      {/* Two doors, side by side. Someone holding a card and someone browsing are different
          people, and burying activation a level down loses the one who already paid. */}
      <p className="auth-page__links">
        {registering ? (
          <button type="button" className="auth-link" onClick={() => setMode('login')}>
            {copy.auth.login.registerSwitch}
          </button>
        ) : (
          <button type="button" className="auth-link" onClick={() => setMode('register')}>
            {copy.auth.login.noAccount}
          </button>
        )}
        <span aria-hidden="true">·</span>
        <Link to={fromExport ? '/activate?from=export' : '/activate'}>{copy.auth.login.haveCode}</Link>
      </p>
    </AuthLayout>
  );
}
