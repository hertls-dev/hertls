import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from './AuthLayout';
import { describeAuthError, passwordStrength } from './messages';
import { useAuth } from '../../lib/auth/AuthProvider';
import type { AppCopy } from '../../i18n';

/**
 * Where a reset link lands. The token is spent here, once — the server invalidates it and signs
 * every device out, because whoever was holding a session is not necessarily the person who just
 * proved they read the mailbox.
 */
export function ResetPage({ copy }: { copy: AppCopy }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { completePasswordReset } = useAuth();

  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const strength = passwordStrength(password);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (password !== repeat) {
      setError(copy.auth.account.passwordMismatch);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await completePasswordReset({ token, password });
      toast.success(copy.auth.reset.done);
      navigate('/login', { replace: true });
    } catch (failure) {
      setError(describeAuthError(failure, copy));
    } finally {
      setPending(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout copy={copy} title={copy.auth.reset.title}>
        <p className="auth-page__error" role="alert">
          {copy.auth.errors.resetInvalid}
        </p>
        <p className="auth-page__links">
          <Link to="/login">{copy.auth.reset.backToLogin}</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout copy={copy} title={copy.auth.reset.title}>
      <p className="auth-page__lede">{copy.auth.reset.description}</p>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-field">
          <Label htmlFor="reset-password">{copy.auth.account.newPassword}</Label>
          <Input
            id="reset-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            required
            autoFocus
          />
          <p className="auth-field__hint">
            {password
              ? copy.auth.activate.strengthLabel.replace(
                  '{level}',
                  strength === 'weak'
                    ? copy.auth.activate.strengthWeak
                    : strength === 'fair'
                      ? copy.auth.activate.strengthFair
                      : copy.auth.activate.strengthStrong
                )
              : copy.auth.activate.passwordHint}
          </p>
        </div>

        <div className="auth-field">
          <Label htmlFor="reset-repeat">{copy.auth.account.confirmPassword}</Label>
          <Input
            id="reset-repeat"
            type="password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        {error ? (
          <p className="auth-page__error" role="alert">
            {error}
          </p>
        ) : null}

        <p className="auth-page__muted">{copy.auth.reset.signsOut}</p>

        <Button type="submit" disabled={pending || password.length < 8}>
          {pending ? copy.auth.shared.working : copy.auth.reset.submit}
        </Button>
      </form>
    </AuthLayout>
  );
}
