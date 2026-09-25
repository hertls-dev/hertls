import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  const usingStandIn = import.meta.env.DEV && import.meta.env.VITE_AUTH !== 'live';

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
      toast.success(`${updated.displayName} ${enabled ? 'enabled' : 'disabled'}.`);
    } catch (failure) {
      toast.error(describeAuthError(failure, copy));
    } finally {
      setPaymentBusy(null);
    }
  }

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
        <h1>{copy.auth.admin.title}</h1>
        <p className="account-block__meta">{copy.auth.admin.description}</p>
      </header>

      {usingStandIn ? (
        <p className="auth-page__error" role="alert">
          {copy.auth.admin.mockNotice}
        </p>
      ) : null}

      <section className="account-block payment-admin" aria-labelledby="payment-channels-title">
        <div className="account-block__head">
          <h2 id="payment-channels-title">Payment channels</h2>
          <span className="account-block__meta">V1 routing switches</span>
        </div>
        <p className="account-block__meta">
          Enable only channels whose provider setup is ready. A disabled channel is hidden from checkout and cannot create new payments.
        </p>
        {paymentChannels === null ? null : paymentChannels.length === 0 ? (
          <p className="account-block__empty">No payment channels found. Run the latest D1 migrations.</p>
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
                  {channel.configured ? 'Configured' : 'Needs provider setup'}
                </span>
                <Switch
                  checked={channel.enabled}
                  disabled={paymentBusy === channel.id}
                  aria-label={`Toggle ${channel.displayName}`}
                  onCheckedChange={(checked) => void togglePaymentChannel(channel, checked)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="account-block" aria-labelledby="mint-title">
        <h2 id="mint-title">{copy.auth.admin.mintTitle}</h2>
        <form className="auth-form admin-form" onSubmit={submitMint}>
          <div className="admin-form__row">
            <div className="auth-field">
              <Label htmlFor="mint-plan">{copy.auth.admin.plan}</Label>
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
              <Label htmlFor="mint-quantity">{copy.auth.admin.quantity}</Label>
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
            <Label htmlFor="mint-origin">{copy.auth.admin.origin}</Label>
            <Input id="mint-origin" value={origin} onChange={(event) => setOrigin(event.target.value)} required />
            <p className="auth-field__hint">{copy.auth.admin.originHint}</p>
          </div>

          <div className="admin-form__row">
            <div className="auth-field">
              <Label htmlFor="mint-channel">{copy.auth.admin.channel}</Label>
              <Input id="mint-channel" value={channel} onChange={(event) => setChannel(event.target.value)} />
            </div>
            <div className="auth-field">
              <Label htmlFor="mint-note">{copy.auth.admin.note}</Label>
              <Input id="mint-note" value={note} onChange={(event) => setNote(event.target.value)} />
            </div>
          </div>

          <div className="auth-field">
            <Label htmlFor="mint-until">{copy.auth.admin.redeemableUntil}</Label>
            <Input id="mint-until" type="date" value={redeemableUntil} onChange={(event) => setRedeemableUntil(event.target.value)} />
            <p className="auth-field__hint">{copy.auth.admin.redeemableHint}</p>
          </div>

          <Button type="submit" disabled={minting}>
            {minting ? copy.auth.shared.working : copy.auth.admin.submit}
          </Button>
        </form>
      </section>

      {batch ? (
        <section className="account-block" aria-labelledby="batch-title">
          <div className="account-block__head">
            <h2 id="batch-title">{batch.id}</h2>
            <span className="account-block__actions">
              <Button variant="secondary" size="sm" onClick={() => window.print()}>
                {copy.auth.admin.print}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadBlob(`${batch.id}.csv`, new Blob([batch.csv], { type: 'text/csv' }))}
              >
                {copy.auth.admin.download}
              </Button>
            </span>
          </div>
          {/* Shown once, on the only screen that will ever have them. A batch of one — a card for
              yourself — is read from here rather than out of a spreadsheet. */}
          <p className="auth-field__warning">{copy.auth.admin.onceWarning}</p>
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

      <section className="account-block" aria-labelledby="batches-title">
        <h2 id="batches-title">{copy.auth.admin.batchesTitle}</h2>
        {batches === null ? null : batches.length === 0 ? (
          <p className="account-block__empty">{copy.auth.admin.batchesEmpty}</p>
        ) : (
          <ul className="batch-list">
            {batches.map((entry) => (
              <li key={entry.id}>
                <span className="batch-list__plan">{copy.auth.plan[entry.plan]}</span>
                <span className="batch-list__meta">{formatMoment(entry.created_at, language)}</span>
                <span className="batch-list__meta">{[entry.channel, entry.note].filter(Boolean).join(' · ')}</span>
                <span className="batch-list__count">
                  {copy.auth.admin.batchProgress
                    .replace('{redeemed}', String(entry.redeemed))
                    .replace('{minted}', String(entry.minted))}
                  {entry.revoked > 0 ? ` · ${copy.auth.admin.batchRevoked.replace('{n}', String(entry.revoked))}` : ''}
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

      <section className="account-block" aria-labelledby="lookup-title">
        <h2 id="lookup-title">{copy.auth.admin.lookupTitle}</h2>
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
            {copy.auth.admin.lookupSubmit}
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
                <dt>{copy.auth.admin.plan}</dt>
                <dd>{copy.auth.plan[card.plan]}</dd>
                <dd />
              </div>
              <div>
                <dt>{copy.auth.admin.statusLabel}</dt>
                <dd>{card.status}</dd>
                <dd />
              </div>
              <div>
                <dt>{copy.auth.admin.usedLabel}</dt>
                <dd>
                  {card.redeemed_at
                    ? `${formatMoment(card.redeemed_at, language)} · ${card.account_id}`
                    : copy.auth.admin.unused}
                </dd>
                <dd />
              </div>
              <div>
                <dt>{copy.auth.admin.createdAt}</dt>
                <dd>{formatMoment(card.created_at, language)}</dd>
                <dd />
              </div>
              {card.note || card.channel ? (
                <div>
                  <dt>{copy.auth.admin.note}</dt>
                  <dd>{[card.channel, card.note].filter(Boolean).join(' · ')}</dd>
                  <dd />
                </div>
              ) : null}
            </dl>
            <span className="account-block__actions">
              {card.status === 'unused' && card.used_count === 0 ? (
                <Button variant="destructive" size="sm" onClick={() => openCardAction('delete')} disabled={busy}>
                  {copy.auth.admin.delete}
                </Button>
              ) : null}
              {card.status === 'revoked' ? null : (
                <Button variant="destructive" size="sm" onClick={() => openCardAction('revoke')} disabled={busy}>
                  {copy.auth.admin.revoke}
                </Button>
              )}
            </span>
          </>
        ) : null}
      </section>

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
