import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { CodeInput } from './CodeInput';
import { AuthLayout } from './AuthLayout';
import { describeAuthError, passwordStrength, safeNext } from './messages';
import { formatCode, inspectCode } from '../../lib/activationCode';
import { useAuth } from '../../lib/auth/AuthProvider';
import { mockAuthClient, demoCodeList } from '../../lib/auth/client';
import type { Plan } from '../../lib/auth/types';
import type { AppCopy, Language } from '../../i18n';

type Screen = 'code' | 'account' | 'done';

interface ActivatePageProps {
  copy: AppCopy;
  language: Language;
}

function formatDate(iso: string, language: Language): string {
  return new Date(iso).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function ActivatePage({ copy, language }: ActivatePageProps) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { snapshot, redeem, registerWithCode } = useAuth();
  const from = params.get('from');

  // A card's QR code carries `?code=`, so the common path through this page starts with the code
  // already in and the person only confirming it.
  const [code, setCode] = useState(() => params.get('code') ?? '');
  const [screen, setScreen] = useState<Screen>('code');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [granted, setGranted] = useState<{ plan: Plan; until: string | null } | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [usernameFree, setUsernameFree] = useState<boolean | null>(null);

  const hintId = useId();
  const errorId = useId();
  const shape = inspectCode(code);
  const signedIn = snapshot !== null;

  // Debounced, and the answer is only ever a boolean: it says whether this name can be taken,
  // never anything about the account that might already hold it.
  const checked = useRef('');
  useEffect(() => {
    // The reset lives in the change handler, not here: clearing it from inside the effect would
    // be a second render kicked off by the first, for something already known at the keystroke.
    if (username.length < 3) return;
    const timer = setTimeout(() => {
      checked.current = username;
      mockAuthClient.usernameAvailable(username).then((free) => {
        if (checked.current === username) setUsernameFree(free);
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [username]);

  const strength = useMemo(() => passwordStrength(password), [password]);

  function advance(): void {
    if (shape !== 'valid') {
      setError(copy.auth.code.malformed);
      return;
    }
    setError(null);
    // Someone already signed in is renewing, not opening an account. The second screen has
    // nothing to ask them.
    if (signedIn) void submitRedeem();
    else setScreen('account');
  }

  async function submitRedeem(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const result = await redeem(code);
      setGranted({ plan: result.plan, until: result.grantedUntil });
      setScreen('done');
    } catch (failure) {
      setError(describeAuthError(failure, copy));
      setScreen('code');
    } finally {
      setPending(false);
    }
  }

  async function submitRegister(event: FormEvent): Promise<void> {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await registerWithCode({ code, username, password, email: email.trim() || null });
      setGranted({ plan: result.plan, until: result.grantedUntil });
      setScreen('done');
    } catch (failure) {
      setError(describeAuthError(failure, copy));
    } finally {
      setPending(false);
    }
  }

  if (screen === 'done' && granted) {
    const planName = copy.auth.plan[granted.plan];
    return (
      <AuthLayout copy={copy} title={copy.auth.activate.successTitle} tone="success">
        <p className="auth-page__lede">
          {granted.until
            ? copy.auth.activate.successUntil.replace('{plan}', planName).replace('{date}', formatDate(granted.until, language))
            : copy.auth.activate.successLifetime}
        </p>
        <p className="auth-page__muted">{copy.auth.activate.successUnlimited}</p>
        <div className="auth-page__actions">
          {from === 'export' ? (
            <Button onClick={() => navigate('/create?step=download')}>{copy.auth.activate.successExport}</Button>
          ) : (
            <Button onClick={() => navigate('/create')}>{copy.auth.activate.successStart}</Button>
          )}
          <Button variant="secondary" onClick={() => navigate('/account')}>
            {copy.auth.activate.successAccount}
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (screen === 'account') {
    const canSubmit = username.length >= 3 && password.length >= 8 && accepted && usernameFree !== false && !pending;
    return (
      <AuthLayout copy={copy} title={copy.auth.activate.accountTitle} onBack={() => setScreen('code')}>
        <p className="auth-page__lede">{copy.auth.activate.ready.replace('{code}', formatCode(code).slice(-4))}</p>
        <form className="auth-form" onSubmit={submitRegister}>
          <div className="auth-field">
            <Label htmlFor="activate-username">{copy.auth.activate.username}</Label>
            <Input
              id="activate-username"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value.replace(/[^\w]/g, '').slice(0, 24));
                setUsernameFree(null);
              }}
              autoComplete="username"
              required
            />
            <p className="auth-field__hint">
              {usernameFree === false
                ? copy.auth.activate.usernameTaken
                : usernameFree === true
                  ? copy.auth.activate.usernameFree
                  : copy.auth.activate.usernameHint}
            </p>
          </div>

          <div className="auth-field">
            <Label htmlFor="activate-password">{copy.auth.activate.password}</Label>
            <div className="auth-field__adorned">
              <Input
                id="activate-password"
                type={revealed ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                required
              />
              <Button type="button" variant="ghost" size="sm" onClick={() => setRevealed((current) => !current)}>
                {revealed ? copy.auth.shared.hide : copy.auth.shared.show}
              </Button>
            </div>
            <p className="auth-field__hint">
              {password
                ? copy.auth.activate.strengthLabel.replace(
                    '{level}',
                    strength === 'weak' ? copy.auth.activate.strengthWeak : strength === 'fair' ? copy.auth.activate.strengthFair : copy.auth.activate.strengthStrong
                  )
                : copy.auth.activate.passwordHint}
            </p>
          </div>

          <div className="auth-field">
            <Label htmlFor="activate-email">{copy.auth.activate.email}</Label>
            <Input
              id="activate-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
            {/* The only recovery path there is. It is stated where the decision is made, not in a
                settings page the person will not visit until they have already lost the password. */}
            {email.trim() === '' ? <p className="auth-field__warning">{copy.auth.activate.emailWarning}</p> : null}
          </div>

          <label className="auth-checkbox">
            <Checkbox checked={accepted} onCheckedChange={(state) => setAccepted(state === true)} />
            <span>{copy.auth.activate.terms}</span>
          </label>

          {error ? (
            <p className="auth-page__error" role="alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" disabled={!canSubmit}>
            {pending ? copy.auth.shared.working : copy.auth.activate.submit}
          </Button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout copy={copy} eyebrow={copy.auth.activate.eyebrow} title={copy.auth.activate.title}>
      <p className="auth-page__lede">{copy.auth.activate.description}</p>

      <CodeInput
        copy={copy}
        value={code}
        onChange={(next) => {
          setCode(next);
          setError(null);
        }}
        onComplete={() => setError(null)}
        disabled={pending}
        invalid={shape === 'malformed'}
        describedBy={error ? errorId : hintId}
      />

      {/* Rendered in place rather than as a toast: this is exactly the moment the person is
          comparing the screen against the card, and a message that disappears is no help. */}
      {error ? (
        <p className="auth-page__error" id={errorId} role="alert">
          {error}
        </p>
      ) : (
        <p className="auth-page__muted" id={hintId}>
          {copy.auth.code.hint}
        </p>
      )}

      <Button onClick={advance} disabled={shape !== 'valid' || pending}>
        {pending ? copy.auth.shared.working : copy.auth.activate.next}
      </Button>

      <p className="auth-page__links">
        <Link to={`/login?next=${encodeURIComponent(safeNext(params.get('next')))}`}>{copy.auth.activate.haveAccount}</Link>
        <span aria-hidden="true">·</span>
        <Link to="/login?mode=register">{copy.auth.activate.noCode}</Link>
      </p>

      {import.meta.env.DEV ? (
        <aside className="auth-demo">
          <p className="auth-demo__title">{copy.auth.code.demoTitle}</p>
          <ul>
            {demoCodeList.map((entry) => (
              <li key={entry.code}>
                <code>{entry.display}</code>
                <span>{copy.auth.plan[entry.plan]}</span>
              </li>
            ))}
          </ul>
          <p className="auth-demo__hint">{copy.auth.code.demoHint}</p>
        </aside>
      ) : null}
    </AuthLayout>
  );
}
