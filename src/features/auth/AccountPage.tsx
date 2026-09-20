import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Disclosure } from '../../shared/ui/Disclosure';
import { EntitlementCard } from './EntitlementCard';
import { ChangeEmailDialog, ChangePasswordDialog } from './CredentialDialogs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { useAuth } from '../../lib/auth/AuthProvider';
import type { AppCopy, Language } from '../../i18n';
import { BrandMark } from '../../components/BrandMark';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { useLanguage } from '../../lib/language';
import { describeAuthError } from './messages';

const MAX_DEVICES = 3;

function formatMoment(iso: string, language: Language): string {
  return new Date(iso).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatDay(iso: string, language: Language): string {
  return new Date(iso).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function AccountPage({ copy, language }: { copy: AppCopy; language: Language }) {
  const navigate = useNavigate();
  const { setLanguage } = useLanguage();
  const { snapshot, access, loading, revokeSession, revokeOtherSessions, deleteAccount } = useAuth();
  const [confirmation, setConfirmation] = useState('');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !snapshot) navigate('/login?next=/account', { replace: true });
  }, [loading, snapshot, navigate]);

  if (!snapshot || !access) return null;

  async function confirmDeleteAccount(): Promise<void> {
    setDeletePending(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      toast.success(copy.auth.account.deleted);
      navigate('/', { replace: true });
    } catch (failure) {
      setDeleteError(describeAuthError(failure, copy));
    } finally {
      setDeletePending(false);
    }
  }

  const { account, sessions, redemptions } = snapshot;

  return (
    <main className="account-page" id="main-workspace" tabIndex={-1}>
      <header className="account-page__header">
        <div className="auth-page__topbar">
          <Link className="auth-page__brand" to="/" aria-label={copy.sidebar.title}>
            <BrandMark />
            <strong>Hertls</strong>
          </Link>
          <LanguageSwitch language={language} copy={copy} onLanguageChange={setLanguage} compact />
        </div>
        <h1>{copy.auth.account.title}</h1>
      </header>

      <EntitlementCard access={access} copy={copy} language={language} />

      <section className="account-block" aria-labelledby="profile-title">
        <h2 id="profile-title">{copy.auth.account.profileTitle}</h2>
        <dl className="account-rows">
          <div>
            <dt>{copy.auth.account.username}</dt>
            <dd>
              {account.username}
              {/* A permission, shown apart from the entitlement above it. Being the operator is
                  not a tier above Lifetime; it opens the card admin and nothing else. */}
              {account.role === 'admin' ? <span className="account-rows__badge">{copy.auth.account.adminBadge}</span> : null}
            </dd>
          </div>
          <div>
            <dt>{copy.auth.account.email}</dt>
            <dd>
              {account.email ?? <span className="account-rows__missing">{copy.auth.account.emailMissing}</span>}
              {account.email ? null : <span className="account-rows__warning">{copy.auth.account.emailWarning}</span>}
            </dd>
            <dd className="account-rows__action">
              <Button variant="secondary" size="sm" onClick={() => setEmailOpen(true)}>
                {account.email ? copy.auth.account.changePassword : copy.auth.account.bindEmail}
              </Button>
            </dd>
          </div>
          <div>
            <dt>{copy.auth.account.password}</dt>
            <dd>••••••••</dd>
            <dd className="account-rows__action">
              <Button variant="secondary" size="sm" onClick={() => setPasswordOpen(true)}>
                {copy.auth.account.changePassword}
              </Button>
            </dd>
          </div>
        </dl>
      </section>

      <section className="account-block" aria-labelledby="devices-title">
        <div className="account-block__head">
          <h2 id="devices-title">{copy.auth.account.devicesTitle}</h2>
          <span className="account-block__meta">
            {copy.auth.account.devicesCount.replace('{used}', String(sessions.length)).replace('{max}', String(MAX_DEVICES))}
          </span>
        </div>
        <ul className="device-list">
          {sessions.map((session) => (
            <li key={session.id} className={session.current ? 'device-list__item is-current' : 'device-list__item'}>
              <span className="device-list__dot" aria-hidden="true" />
              <span className="device-list__name">
                {session.label} · {session.agent}
              </span>
              <span className="device-list__meta">
                {session.current ? copy.auth.account.deviceCurrent : formatMoment(session.lastSeenAt, language)}
              </span>
              {session.current ? null : (
                <Button variant="ghost" size="sm" onClick={() => void revokeSession(session.id)}>
                  {copy.auth.account.deviceSignOut}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {sessions.length > 1 ? (
          <Button variant="secondary" size="sm" onClick={() => void revokeOtherSessions()}>
            {copy.auth.account.deviceSignOutOthers}
          </Button>
        ) : null}
      </section>

      <section className="account-block" aria-labelledby="history-title">
        <h2 id="history-title">{copy.auth.account.historyTitle}</h2>
        {redemptions.length === 0 ? (
          <p className="account-block__empty">{copy.auth.account.historyEmpty}</p>
        ) : (
          <ul className="redemption-list">
            {redemptions.map((entry) => (
              <li key={entry.id}>
                <span>{formatDay(entry.redeemedAt, language)}</span>
                <span>{copy.auth.plan[entry.plan]}</span>
                <span>{entry.addedDays === null ? copy.auth.account.historyLifetime : copy.auth.account.historyDays.replace('{n}', String(entry.addedDays))}</span>
                {/* Only the last group was ever kept, so this is all support can quote back — and
                    all a leaked receipt is worth. */}
                <code>{entry.maskedCode}</code>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Disclosure title={copy.auth.account.dangerTitle} meta={copy.auth.account.dangerDelete}>
        <div className="account-danger">
          <p>{copy.auth.account.dangerDescription}</p>
          <Label htmlFor="danger-confirm">{copy.auth.account.dangerConfirm.replace('{username}', account.username)}</Label>
          <Input id="danger-confirm" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" />
          {/* Typing the username is the point: a confirm dialog is dismissed by reflex, a name
              has to be read off the screen above it. */}
          <Button variant="destructive" disabled={confirmation !== account.username} onClick={() => setDeleteOpen(true)}>
            {copy.auth.account.dangerDelete}
          </Button>
        </div>
      </Disclosure>

      <ChangePasswordDialog copy={copy} open={passwordOpen} onOpenChange={setPasswordOpen} />
      <ChangeEmailDialog copy={copy} open={emailOpen} onOpenChange={setEmailOpen} existing={account.email} />

      {/* Two gates, not one: the username has to be typed to arm the button, and the dialog then
          states plainly what is not coming back. Deleting an account is the one action here that
          no support ticket can undo. */}
      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!deletePending) {
            setDeleteOpen(open);
            if (!open) setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.auth.account.deleteDialogTitle}</AlertDialogTitle>
            <AlertDialogDescription>{copy.auth.account.deleteDialogBody}</AlertDialogDescription>
            {deleteError ? (
              <p className="auth-page__error" role="alert">
                {deleteError}
              </p>
            ) : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePending}>{copy.auth.shared.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePending}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeleteAccount();
              }}
            >
              {deletePending ? copy.auth.shared.working : copy.auth.account.dangerDelete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
