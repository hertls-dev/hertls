import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BrandMark } from '../../components/BrandMark';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { useAuth } from '../../lib/auth/AuthProvider';
import { useLanguage } from '../../lib/language';
import { paymentClient } from '../../lib/payment/client';
import type { AvailablePaymentMethod, CreatePaymentRequest } from '../../lib/payment/contract';
import { describeAuthError } from '../auth/messages';
import type { AppCopy, Language } from '../../i18n';

const PRICE_OPTIONS = {
  USD: [
    { id: 'pro_monthly_usd', label: 'Pro Monthly', amount: '$9' },
    { id: 'pro_yearly_usd', label: 'Pro Yearly', amount: '$99' },
    { id: 'pro_lifetime_usd', label: 'Lifetime', amount: '$299' }
  ],
  CNY: [
    { id: 'pro_monthly_cny', label: 'Pro 月付', amount: '¥68' },
    { id: 'pro_yearly_cny', label: 'Pro 年付', amount: '¥680' },
    { id: 'pro_lifetime_cny', label: '永久版', amount: '¥1999' }
  ]
} as const;

type Currency = keyof typeof PRICE_OPTIONS;

function marketFor(currency: Currency): 'GLOBAL' | 'CHINA' {
  return currency === 'CNY' ? 'CHINA' : 'GLOBAL';
}

function heading(language: Language): { title: string; description: string; providerSetup: string; noMethods: string } {
  return language === 'zh'
    ? {
        title: '购买权益',
        description: '选择套餐和支付方式。可用方式由超级管理员在支付渠道中开启。',
        providerSetup: '这个渠道已经开启，但还没有完成 Provider 配置，暂时不能真实收款。',
        noMethods: '当前币种没有可用支付方式，请先让超级管理员开启支付渠道。'
      }
    : {
        title: 'Buy access',
        description: 'Choose a plan and payment method. Available methods are controlled by the admin payment channel switches.',
        providerSetup: 'This channel is enabled, but its provider setup is not complete yet.',
        noMethods: 'No payment methods are available for this currency yet.'
      };
}

export function PaymentPage({ copy, language }: { copy: AppCopy; language: Language }) {
  const navigate = useNavigate();
  const { setLanguage } = useLanguage();
  const { snapshot, loading } = useAuth();
  const [currency, setCurrency] = useState<Currency>('USD');
  const [priceIdByCurrency, setPriceIdByCurrency] = useState<Record<Currency, CreatePaymentRequest['priceId']>>({
    USD: 'pro_monthly_usd',
    CNY: 'pro_monthly_cny'
  });
  const [methods, setMethods] = useState<AvailablePaymentMethod[]>([]);
  const [methodKey, setMethodKey] = useState('');
  const [busy, setBusy] = useState(false);
  const text = heading(language);
  const priceId = priceIdByCurrency[currency];

  useEffect(() => {
    if (loading) return;
    if (!snapshot) navigate('/login?next=/billing', { replace: true });
  }, [loading, navigate, snapshot]);

  useEffect(() => {
    paymentClient
      .methods(currency, marketFor(currency))
      .then((next) => {
        setMethods(next);
        setMethodKey(next[0] ? `${next[0].provider}:${next[0].method}` : '');
      })
      .catch(() => setMethods([]));
  }, [currency]);

  const selectedMethod = useMemo(
    () =>
      methods.find(
        (method) => method.currency === currency && method.market === marketFor(currency) && `${method.provider}:${method.method}` === methodKey
      ) ?? null,
    [currency, methodKey, methods]
  );

  if (!snapshot) return null;

  async function submit(): Promise<void> {
    if (!selectedMethod) return;
    setBusy(true);
    try {
      const payment = await paymentClient.create({
        priceId,
        provider: selectedMethod.provider,
        method: selectedMethod.method
      });
      if (payment.action.type === 'REDIRECT') {
        window.location.assign(payment.action.url);
      } else {
        toast.error(text.providerSetup);
      }
    } catch (failure) {
      toast.error(describeAuthError(failure, copy));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-page payment-page" id="main-workspace" tabIndex={-1}>
      <header className="account-page__header">
        <div className="auth-page__topbar">
          <Link className="auth-page__brand" to="/" aria-label={copy.sidebar.title}>
            <BrandMark />
            <strong>Hertls</strong>
          </Link>
          <LanguageSwitch language={language} copy={copy} onLanguageChange={setLanguage} compact />
        </div>
        <h1>{text.title}</h1>
        <p className="account-block__meta">{text.description}</p>
      </header>

      <section className="account-block" aria-labelledby="billing-plan-title">
        <h2 id="billing-plan-title">Plan</h2>
        <div className="admin-form__row">
          <div className="auth-field">
            <Label htmlFor="billing-currency">Currency</Label>
            <Select value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
              <SelectTrigger id="billing-currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USD">USD</SelectItem>
                <SelectItem value="CNY">CNY</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="auth-field">
            <Label htmlFor="billing-plan">Plan</Label>
            <Select
              value={priceId}
              onValueChange={(value) =>
                setPriceIdByCurrency((current) => ({ ...current, [currency]: value as CreatePaymentRequest['priceId'] }))
              }
            >
              <SelectTrigger id="billing-plan">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRICE_OPTIONS[currency].map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.label} · {option.amount}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section className="account-block" aria-labelledby="billing-method-title">
        <h2 id="billing-method-title">Payment method</h2>
        {methods.length === 0 ? (
          <p className="account-block__empty">{text.noMethods}</p>
        ) : (
          <div className="payment-method-grid">
            {methods.map((method) => {
              const key = `${method.provider}:${method.method}`;
              return (
                <button
                  key={key}
                  className="payment-method-button"
                  type="button"
                  aria-pressed={methodKey === key}
                  onClick={() => setMethodKey(key)}
                >
                  <strong>{method.displayName}</strong>
                  <span>{method.configured ? method.provider : text.providerSetup}</span>
                </button>
              );
            })}
          </div>
        )}

        <Button type="button" disabled={!selectedMethod || busy} onClick={() => void submit()}>
          {busy ? copy.auth.shared.working : 'Continue'}
        </Button>
      </section>
    </main>
  );
}
