import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, KeyRound, Layers3, Search, ShieldCheck, TicketPlus, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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
import { adminClient, type BatchSummary, type CardStatus } from '../../lib/auth/adminClient';
import { CardQr } from './CardQr';
import type { MintedCard } from '../../lib/auth/cards';
import type { Plan } from '../../lib/auth/types';
import { describeAuthError } from '../auth/messages';
import { downloadBlob } from '../../lib/download';
import { formatCode, inspectCode, normalizeCode } from '../../lib/activationCode';
import type { AppCopy, Language } from '../../i18n';
import { BrandMark } from '../../components/BrandMark';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { useLanguage } from '../../lib/language';
import { paymentAdminClient } from '../../lib/payment/client';
import type { PaymentChannel } from '../../lib/payment/contract';

const PLANS: Plan[] = ['month', 'year', 'lifetime'];
type AdminSection = 'permissions' | 'cards' | 'payments' | 'batches' | 'lookup';

function formatMoment(iso: string, language: Language): string {
  return new Date(iso).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

export function AdminPage({ copy, language }: { copy: AppCopy; language: Language }) {
  const navigate = useNavigate();
  const { setLanguage } = useLanguage();
  const { snapshot, loading } = useAuth();

  const [plan, setPlan] = useState<Plan>('year');
  const [quantity, setQuantity] = useState(50);
  // Defaulted to wherever this page is being served from, which is nearly always the right
  // answer. Guarded because the first paint is also measured without a browser around it.
  const [origin, setOrigin] = useState(() => (typeof window === 'undefined' ? '' : window.location.origin));
  const [channel, setChannel] = useState('');
  const [note, setNote] = useState('');
  const [redeemableUntil, setRedeemableUntil] = useState('');
  const [minting, setMinting] = useState(false);
  const [batch, setBatch] = useState<{ id: string; csv: string; cards: MintedCard[] } | null>(null);

  const [batches, setBatches] = useState<BatchSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [card, setCard] = useState<CardStatus | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cardAction, setCardAction] = useState<'delete' | 'revoke' | null>(null);
  const [cardActionError, setCardActionError] = useState<string | null>(null);
  const [paymentChannels, setPaymentChannels] = useState<PaymentChannel[] | null>(null);
  const [paymentBusy, setPaymentBusy] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<AdminSection>('permissions');
  const [roleUsername, setRoleUsername] = useState('');
  const [role, setRole] = useState<'user' | 'admin'>('admin');
  const [adminToken, setAdminToken] = useState('');
  const [roleBusy, setRoleBusy] = useState(false);
  const usingStandIn = import.meta.env.DEV && import.meta.env.VITE_AUTH !== 'live';
  const adminCopy = copy.auth.admin;

  /**
   * The page is for one person, so the guard is the routing rather than a feature flag: anyone
   * else is sent to their own account. The server refuses them regardless — this only spares them
   * a screen of controls that would all fail.
   */
  useEffect(() => {
    if (loading) return;
    if (!snapshot) navigate('/login?next=/admin', { replace: true });
    else if (snapshot.account.role !== 'admin') navigate('/account', { replace: true });
  }, [loading, snapshot, navigate]);

  // Loaded once the page is known to be reachable, and again after a mint, so the list never
  // shows a batch count that the operator just changed.
  useEffect(() => {
    if (snapshot?.account.role !== 'admin' || usingStandIn) return;
    adminClient.batches().then(setBatches).catch(() => setBatches([]));
  }, [snapshot, usingStandIn, batch]);

  useEffect(() => {
    if (snapshot?.account.role !== 'admin' || usingStandIn) return;
    paymentAdminClient.channels().then(setPaymentChannels).catch(() => setPaymentChannels([]));
  }, [snapshot, usingStandIn]);

  if (!snapshot || snapshot.account.role !== 'admin') return null;

  const redeemedCount = batches?.reduce((sum, entry) => sum + entry.redeemed, 0) ?? 0;
  const mintedCount = batches?.reduce((sum, entry) => sum + entry.minted, 0) ?? 0;
  const enabledChannels = paymentChannels?.filter((entry) => entry.enabled).length ?? 0;
  const configuredChannels = paymentChannels?.filter((entry) => entry.configured).length ?? 0;
  const navItems = [
    { id: 'permissions', label: adminCopy.permissionsTitle, icon: ShieldCheck },
    { id: 'cards', label: adminCopy.mintTitle, icon: TicketPlus },
    { id: 'payments', label: adminCopy.paymentTitle, icon: CreditCard },
    { id: 'batches', label: adminCopy.batchesTitle, icon: Layers3 },
    { id: 'lookup', label: adminCopy.lookupTitle, icon: Search }
  ] satisfies { id: AdminSection; label: string; icon: LucideIcon }[];

  async function submitRole(event: FormEvent): Promise<void> {
    event.preventDefault();
    setRoleBusy(true);
    try {
      const result = await adminClient.setRole(roleUsername.trim(), role, adminToken.trim());
      toast.success(adminCopy.roleSaved.replace('{username}', result.username).replace('{role}', result.role));
      setRoleUsername('');
    } catch (failure) {
      toast.error(describeAuthError(failure, copy));
    } finally {
      setRoleBusy(false);
    }
  }

  async function submitMint(event: FormEvent): Promise<void> {
    event.preventDefault();
    setMinting(true);
    try {
      const result = await adminClient.mint({
        plan,
        quantity,
        origin: origin.replace(/\/$/, ''),
        channel: channel.trim() || undefined,
        note: note.trim() || undefined,
        redeemableUntil: redeemableUntil ? new Date(redeemableUntil).toISOString() : undefined
      });
      setBatch({ id: result.batchId, csv: result.csv, cards: result.cards });
      // Downloaded without being asked for. The response is the only copy there will ever be, and
      // a browser that navigated away before the operator clicked would have destroyed the batch.
      downloadBlob(`${result.batchId}.csv`, new Blob([result.csv], { type: 'text/csv' }));
      toast.success(copy.auth.admin.minted.replace('{count}', String(result.cards.length)).replace('{batch}', result.batchId));
    } catch (failure) {
      toast.error(describeAuthError(failure, copy));
    } finally {
      setMinting(false);
    }
  }

  async function submitLookup(event: FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setLookupError(null);
    setCard(null);
    try {
      setCard(await adminClient.lookup(normalizeCode(query)));
    } catch (failure) {
      setLookupError(describeAuthError(failure, copy));
    } finally {
      setBusy(false);
    }
  }

  async function submitCardAction(): Promise<void> {
    if (!cardAction) return;
    const action = cardAction;
    setBusy(true);
    setCardActionError(null);
    try {
      if (action === 'revoke') {
        await adminClient.revoke(normalizeCode(query));
        toast.success(copy.auth.admin.revoked);
        setCard(await adminClient.lookup(normalizeCode(query)));
      } else {
        await adminClient.deleteUnused(normalizeCode(query));
        toast.success(copy.auth.admin.deleted);
        setCard(null);
        void adminClient.batches().then(setBatches).catch(() => undefined);
      }
      setCardAction(null);
    } catch (failure) {
      setCardActionError(describeAuthError(failure, copy));
    } finally {
      setBusy(false);
    }
  }

  function openCardAction(action: 'delete' | 'revoke'): void {
    setCardActionError(null);
    setCardAction(action);
  }

  async function togglePaymentChannel(channel: PaymentChannel, enabled: boolean): Promise<void> {
    setPaymentBusy(channel.id);
    try {
      const updated = await paymentAdminClient.updateChannel(channel.id, { enabled });
      setPaymentChannels((current) => current?.map((entry) => (entry.id === updated.id ? updated : entry)) ?? [updated]);
      toast.success(
        enabled
          ? adminCopy.paymentEnabled.replace('{channel}', updated.displayName)
          : adminCopy.paymentDisabled.replace('{channel}', updated.displayName)
      );
    } catch (failure) {
      toast.error(describeAuthError(failure, copy));
    } finally {
      setPaymentBusy(null);
    }
  }

  return (
    <main className="admin-console" id="main-workspace" tabIndex={-1}>
      <aside className="admin-console__sidebar" aria-label={adminCopy.navEntry}>
        <div className="admin-console__brand" aria-label={copy.sidebar.title}>
          <BrandMark />
          <span>
            <strong>Hertls</strong>
            <small>{adminCopy.systemLabel}</small>
          </span>
        </div>
        <nav className="admin-console__nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" className={activeSection === item.id ? 'is-active' : ''} onClick={() => setActiveSection(item.id)}>
                <Icon aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="admin-console__operator">
          <KeyRound aria-hidden="true" />
          <span>
            <strong>{snapshot.account.username}</strong>
            <small>{adminCopy.operatorLabel}</small>
          </span>
        </div>
      </aside>

      <div className="admin-console__workspace">
        <header className="admin-console__header">
          <div>
            <p className="admin-console__eyebrow">{adminCopy.eyebrow}</p>
            <h1>{adminCopy.title}</h1>
            <p className="account-block__meta">{adminCopy.description}</p>
          </div>
          <LanguageSwitch language={language} copy={copy} onLanguageChange={setLanguage} compact />
        </header>

        <section className="admin-console__metrics" aria-label={adminCopy.metricsLabel}>
          <div>
            <span>{adminCopy.metricRole}</span>
            <strong>{adminCopy.roleAdmin}</strong>
          </div>
          <div>
            <span>{adminCopy.metricCards}</span>
            <strong>{mintedCount}</strong>
          </div>
          <div>
            <span>{adminCopy.metricRedeemed}</span>
            <strong>{redeemedCount}</strong>
          </div>
          <div>
            <span>{adminCopy.metricChannels}</span>
            <strong>
              {enabledChannels}/{configuredChannels || paymentChannels?.length || 0}
            </strong>
          </div>
        </section>

        {usingStandIn ? (
          <p className="auth-page__error" role="alert">
            {adminCopy.mockNotice}
          </p>
        ) : null}

        <section className="account-block admin-console__panel" aria-labelledby="permissions-title" hidden={activeSection !== 'permissions'}>
          <div className="account-block__head">
            <div>
              <h2 id="permissions-title">{adminCopy.permissionsTitle}</h2>
              <p className="account-block__meta">{adminCopy.permissionsDescription}</p>
            </div>
          </div>
          <form className="auth-form admin-form" onSubmit={submitRole}>
            <div className="admin-form__row">
              <div className="auth-field">
                <Label htmlFor="role-username">{adminCopy.username}</Label>
                <Input id="role-username" value={roleUsername} onChange={(event) => setRoleUsername(event.target.value)} required />
              </div>
              <div className="auth-field">
                <Label htmlFor="role-select">{adminCopy.role}</Label>
                <Select value={role} onValueChange={(value) => setRole(value as 'user' | 'admin')}>
                  <SelectTrigger id="role-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">{adminCopy.roleAdmin}</SelectItem>
                    <SelectItem value="user">{adminCopy.roleUser}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="auth-field">
              <Label htmlFor="admin-token">{adminCopy.adminToken}</Label>
              <Input
                id="admin-token"
                type="password"
                value={adminToken}
                onChange={(event) => setAdminToken(event.target.value)}
                autoComplete="off"
                required
              />
              <p className="auth-field__hint">{adminCopy.adminTokenHint}</p>
            </div>
            <Button type="submit" disabled={roleBusy || !roleUsername.trim() || !adminToken.trim()}>
              {roleBusy ? copy.auth.shared.working : adminCopy.roleSubmit}
            </Button>
          </form>
        </section>

        <section className="account-block payment-admin admin-console__panel" aria-labelledby="payment-channels-title" hidden={activeSection !== 'payments'}>
          <div className="account-block__head">
            <div>
              <h2 id="payment-channels-title">{adminCopy.paymentTitle}</h2>
              <p className="account-block__meta">{adminCopy.paymentDescription}</p>
            </div>
            <span className="account-block__meta">{adminCopy.paymentSwitches}</span>
          </div>
        {paymentChannels === null ? null : paymentChannels.length === 0 ? (
          <p className="account-block__empty">{adminCopy.paymentEmpty}</p>
        ) : (
          <ul className="payment-channel-list">
            {paymentChannels.map((channel) => (
              <li key={channel.id}>
                <div className="payment-channel-list__main">
                  <strong>{channel.displayName}</strong>
                  <span>
                    {channel.provider} · {channel.method} · {channel.market} · {channel.currency}
                  </span>
                </div>
                <span className={channel.configured ? 'payment-channel-list__status is-ready' : 'payment-channel-list__status'}>
                  {channel.configured ? adminCopy.paymentConfigured : adminCopy.paymentNeedsSetup}
                </span>
                <Switch
                  checked={channel.enabled}
                  disabled={paymentBusy === channel.id}
                  aria-label={adminCopy.paymentToggle.replace('{channel}', channel.displayName)}
                  onCheckedChange={(checked) => void togglePaymentChannel(channel, checked)}
                />
              </li>
            ))}
          </ul>
        )}
        </section>

        <section className="account-block admin-console__panel" aria-labelledby="mint-title" hidden={activeSection !== 'cards'}>
        <h2 id="mint-title">{adminCopy.mintTitle}</h2>
        <form className="auth-form admin-form" onSubmit={submitMint}>
          <div className="admin-form__row">
            <div className="auth-field">
              <Label htmlFor="mint-plan">{adminCopy.plan}</Label>
              <Select value={plan} onValueChange={(value) => setPlan(value as Plan)}>
                <SelectTrigger id="mint-plan">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLANS.map((value) => (
                    <SelectItem key={value} value={value}>
                      {copy.auth.plan[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="auth-field">
              <Label htmlFor="mint-quantity">{adminCopy.quantity}</Label>
              <Input
                id="mint-quantity"
                type="number"
                min={1}
                max={500}
                value={quantity}
                onChange={(event) => setQuantity(Math.min(500, Math.max(1, Number(event.target.value) || 1)))}
              />
            </div>
          </div>

          <div className="auth-field">
            <Label htmlFor="mint-origin">{adminCopy.origin}</Label>
            <Input id="mint-origin" value={origin} onChange={(event) => setOrigin(event.target.value)} required />
            <p className="auth-field__hint">{adminCopy.originHint}</p>
          </div>

          <div className="admin-form__row">
            <div className="auth-field">
              <Label htmlFor="mint-channel">{adminCopy.channel}</Label>
              <Input id="mint-channel" value={channel} onChange={(event) => setChannel(event.target.value)} />
            </div>
            <div className="auth-field">
              <Label htmlFor="mint-note">{adminCopy.note}</Label>
              <Input id="mint-note" value={note} onChange={(event) => setNote(event.target.value)} />
            </div>
          </div>

          <div className="auth-field">
            <Label htmlFor="mint-until">{adminCopy.redeemableUntil}</Label>
            <Input id="mint-until" type="date" value={redeemableUntil} onChange={(event) => setRedeemableUntil(event.target.value)} />
            <p className="auth-field__hint">{adminCopy.redeemableHint}</p>
          </div>

          <Button type="submit" disabled={minting}>
            {minting ? copy.auth.shared.working : adminCopy.submit}
          </Button>
        </form>
      </section>

      {batch ? (
        <section className="account-block admin-console__panel" aria-labelledby="batch-title" hidden={activeSection !== 'cards'}>
          <div className="account-block__head">
            <h2 id="batch-title">{batch.id}</h2>
            <span className="account-block__actions">
              <Button variant="secondary" size="sm" onClick={() => window.print()}>
                {adminCopy.print}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadBlob(`${batch.id}.csv`, new Blob([batch.csv], { type: 'text/csv' }))}
              >
                {adminCopy.download}
              </Button>
            </span>
          </div>
          {/* Shown once, on the only screen that will ever have them. A batch of one — a card for
              yourself — is read from here rather than out of a spreadsheet. */}
          <p className="auth-field__warning">{adminCopy.onceWarning}</p>
          <ul className="minted-list">
            {batch.cards.map((minted) => (
              <li key={minted.code}>
                {/* What actually goes on the card: scanning it opens the activation page with the
                    code filled in, which is where most failed activations are lost. */}
                <CardQr url={minted.url} size={72} />
                <span className="minted-list__text">
                  <code>{minted.display}</code>
                  <a href={minted.url}>{minted.url}</a>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

        <section className="account-block admin-console__panel" aria-labelledby="batches-title" hidden={activeSection !== 'batches'}>
        <h2 id="batches-title">{adminCopy.batchesTitle}</h2>
        {batches === null ? null : batches.length === 0 ? (
          <p className="account-block__empty">{adminCopy.batchesEmpty}</p>
        ) : (
          <ul className="batch-list">
            {batches.map((entry) => (
              <li key={entry.id}>
                <span className="batch-list__plan">{copy.auth.plan[entry.plan]}</span>
                <span className="batch-list__meta">{formatMoment(entry.created_at, language)}</span>
                <span className="batch-list__meta">{[entry.channel, entry.note].filter(Boolean).join(' · ')}</span>
                <span className="batch-list__count">
                  {adminCopy.batchProgress
                    .replace('{redeemed}', String(entry.redeemed))
                    .replace('{minted}', String(entry.minted))}
                  {entry.revoked > 0 ? ` · ${adminCopy.batchRevoked.replace('{n}', String(entry.revoked))}` : ''}
                </span>
                {/* A bar rather than a percentage: the useful question is whether a channel is
                    moving cards at all, and that reads faster than a number. */}
                <span className="batch-list__bar" aria-hidden="true">
                  <i style={{ inlineSize: `${entry.minted ? (entry.redeemed / entry.minted) * 100 : 0}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

        <section className="account-block admin-console__panel" aria-labelledby="lookup-title" hidden={activeSection !== 'lookup'}>
        <h2 id="lookup-title">{adminCopy.lookupTitle}</h2>
        <form className="auth-form admin-lookup" onSubmit={submitLookup}>
          <Input
            value={query}
            onChange={(event) => {
              setQuery(formatCode(event.target.value));
              setLookupError(null);
            }}
            placeholder="XXXX-XXXX-XXXX-XXXX"
            aria-label={copy.auth.code.label}
            spellCheck={false}
          />
          <Button type="submit" disabled={busy || inspectCode(query) !== 'valid'}>
            {adminCopy.lookupSubmit}
          </Button>
        </form>

        {lookupError ? (
          <p className="auth-page__error" role="alert">
            {lookupError}
          </p>
        ) : null}

        {card ? (
          <>
            <dl className="account-rows">
              <div>
                <dt>{copy.auth.code.label}</dt>
                <dd>
                  <code>{card.code}</code>
                </dd>
                <dd />
              </div>
              <div>
                <dt>{adminCopy.plan}</dt>
                <dd>{copy.auth.plan[card.plan]}</dd>
                <dd />
              </div>
              <div>
                <dt>{adminCopy.statusLabel}</dt>
                <dd>{card.status}</dd>
                <dd />
              </div>
              <div>
                <dt>{adminCopy.usedLabel}</dt>
                <dd>
                  {card.redeemed_at
                    ? `${formatMoment(card.redeemed_at, language)} · ${card.account_id}`
                    : adminCopy.unused}
                </dd>
                <dd />
              </div>
              <div>
                <dt>{adminCopy.createdAt}</dt>
                <dd>{formatMoment(card.created_at, language)}</dd>
                <dd />
              </div>
              {card.note || card.channel ? (
                <div>
                  <dt>{adminCopy.note}</dt>
                  <dd>{[card.channel, card.note].filter(Boolean).join(' · ')}</dd>
                  <dd />
                </div>
              ) : null}
            </dl>
            <span className="account-block__actions">
              {card.status === 'unused' && card.used_count === 0 ? (
                <Button variant="destructive" size="sm" onClick={() => openCardAction('delete')} disabled={busy}>
                  {adminCopy.delete}
                </Button>
              ) : null}
              {card.status === 'revoked' ? null : (
                <Button variant="destructive" size="sm" onClick={() => openCardAction('revoke')} disabled={busy}>
                  {adminCopy.revoke}
                </Button>
              )}
            </span>
          </>
        ) : null}
        </section>
      </div>

      <AlertDialog
        open={cardAction !== null}
        onOpenChange={(open) => {
          if (!busy) {
            if (!open) setCardAction(null);
            setCardActionError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {cardAction === 'delete' ? copy.auth.admin.deleteDialogTitle : copy.auth.admin.revokeDialogTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {cardAction === 'delete' ? copy.auth.admin.deleteConfirm : copy.auth.admin.revokeConfirm}
            </AlertDialogDescription>
            {cardActionError ? (
              <p className="auth-page__error" role="alert">
                {cardActionError}
              </p>
            ) : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{copy.auth.shared.cancel}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                void submitCardAction();
              }}
            >
              {busy ? copy.auth.shared.working : cardAction === 'delete' ? copy.auth.admin.delete : copy.auth.admin.revoke}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
