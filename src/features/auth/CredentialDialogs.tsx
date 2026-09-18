import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { describeAuthError } from './messages';
import { useAuth } from '../../lib/auth/AuthProvider';
import type { AppCopy } from '../../i18n';

interface DialogProps {
  copy: AppCopy;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Both dialogs ask for the password again before they change anything. The session already
 * proves someone signed in once; it does not prove they are still the one at the keyboard, and
 * these are the two edits that would let a borrowed tab take the account for good.
 *
 * Each form is its own component mounted inside the dialog rather than state held by the wrapper.
 * A closed dialog unmounts its contents, so reopening one starts empty on its own — no effect
 * watching `open` to clear half-typed passwords, and no chance of one being left behind.
 */
function PasswordForm({ copy, onDone }: { copy: AppCopy; onDone: () => void }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    // Checked here rather than at the server: a mismatch is a typo, and sending it would spend
    // one of the five attempts an hour the endpoint allows.
    if (next !== repeat) {
      setError(copy.auth.account.passwordMismatch);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await changePassword({ current, next });
      toast.success(copy.auth.account.passwordSaved);
      onDone();
    } catch (failure) {
      setError(describeAuthError(failure, copy));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-field">
        <Label htmlFor="current-password">{copy.auth.account.currentPassword}</Label>
        <Input id="current-password" type="password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" required />
      </div>
      <div className="auth-field">
        <Label htmlFor="next-password">{copy.auth.account.newPassword}</Label>
        <Input id="next-password" type="password" value={next} onChange={(event) => setNext(event.target.value)} autoComplete="new-password" required />
        <p className="auth-field__hint">{copy.auth.activate.passwordHint}</p>
      </div>
      <div className="auth-field">
        <Label htmlFor="repeat-password">{copy.auth.account.confirmPassword}</Label>
        <Input id="repeat-password" type="password" value={repeat} onChange={(event) => setRepeat(event.target.value)} autoComplete="new-password" required />
      </div>
      {error ? (
        <p className="auth-page__error" role="alert">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onDone}>
          {copy.auth.shared.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? copy.auth.shared.working : copy.auth.account.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ChangePasswordDialog({ copy, open, onOpenChange }: DialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.auth.account.passwordDialogTitle}</DialogTitle>
          <DialogDescription>{copy.auth.account.passwordDialogNote}</DialogDescription>
        </DialogHeader>
        <PasswordForm copy={copy} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EmailForm({ copy, existing, onDone }: { copy: AppCopy; existing: string | null; onDone: () => void }) {
  const { changeEmail } = useAuth();
  const [email, setEmail] = useState(existing ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await changeEmail({ email: email.trim(), password });
      toast.success(copy.auth.account.emailSaved);
      onDone();
    } catch (failure) {
      setError(describeAuthError(failure, copy));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-field">
        <Label htmlFor="account-email">{copy.auth.account.emailAddress}</Label>
        <Input id="account-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
      </div>
      <div className="auth-field">
        <Label htmlFor="account-email-password">{copy.auth.account.confirmWithPassword}</Label>
        <Input id="account-email-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
      </div>
      {error ? (
        <p className="auth-page__error" role="alert">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onDone}>
          {copy.auth.shared.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? copy.auth.shared.working : copy.auth.account.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ChangeEmailDialog({ copy, open, onOpenChange, existing }: DialogProps & { existing: string | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{existing ? copy.auth.account.emailDialogTitleChange : copy.auth.account.emailDialogTitle}</DialogTitle>
          <DialogDescription>{copy.auth.account.emailDialogNote}</DialogDescription>
        </DialogHeader>
        <EmailForm copy={copy} existing={existing} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
