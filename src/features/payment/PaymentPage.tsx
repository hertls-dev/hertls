import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
    { id: 'pro_monthly_usd', plan: 'month', amountMinor: 449, cnyAmount: '¥29.90', recommended: false },
    { id: 'pro_yearly_usd', plan: 'year', amountMinor: 899, cnyAmount: '¥59.90', recommended: true },
    { id: 'pro_lifetime_usd', plan: 'lifetime', amountMinor: 1499, cnyAmount: '¥99.00', recommended: false }
  ],
  CNY: [
    { id: 'pro_monthly_cny', plan: 'month', amountMinor: 2990, cnyAmount: '¥29.90', recommended: false },
    { id: 'pro_yearly_cny', plan: 'year', amountMinor: 5990, cnyAmount: '¥59.90', recommended: true },
    { id: 'pro_lifetime_cny', plan: 'lifetime', amountMinor: 9900, cnyAmount: '¥99.00', recommended: false }
  ]
} as const;

type Currency = keyof typeof PRICE_OPTIONS;
type PriceOption = (typeof PRICE_OPTIONS)[Currency][number];

function marketFor(currency: Currency): 'GLOBAL' | 'CHINA' {
  return currency === 'CNY' ? 'CHINA' : 'GLOBAL';
}

function formatMoney(currency: Currency, amountMinor: number, language: Language): string {
  return new Intl.NumberFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'CNY' ? 1 : 2,
    maximumFractionDigits: 2
  }).format(amountMinor / 100);
}

function heading(language: Language): {
  title: string;
  description: string;
  providerSetup: string;
  noMethods: string;
  currentStatus: string;
  planTitle: string;
  methodTitle: string;
  orderTitle: string;
  currency: string;
  recommended: string;
  confirm: string;
  exchangeNote: string;
  locked: string;
  methodFallback: string;
  planCopy: Record<PriceOption['plan'], { label: string; period: string; description: string }>;
} {
  return language === 'zh'
    ? {
        title: '购买权益',
        description: '解锁无限导出，作品和配置会一直保留。',
        providerSetup: '这个渠道已经开启，但还没有完成 Provider 配置，暂时不能真实收款。',
        noMethods: '当前币种没有可用支付方式，请切换币种或联系支持。',
        currentStatus: '当前账号可购买导出权益，支付成功后立即生效。',
        planTitle: '选择套餐',
        methodTitle: '选择支付方式',
        orderTitle: '订单确认',
        currency: '支付币种',
        recommended: '推荐',
        confirm: '确认并支付',
        exchangeNote: '按当前汇率由 {amount} 换算，最终扣款金额以支付页面为准。',
        locked: '本订单金额创建后锁定 15 分钟。',
        methodFallback: '请选择一个可用支付方式。',
        planCopy: {
          month: { label: '月卡', period: '30 天', description: '适合短期项目和临时交付。' },
          year: { label: '年卡', period: '365 天', description: '接近两个月月卡价格，获得一整年权益。' },
          lifetime: { label: '永久卡', period: '永久', description: '一次买断，长期导出不再受限。' }
        }
      }
    : {
        title: 'Buy access',
        description: 'Unlock unlimited exports. Your work and settings stay intact.',
        providerSetup: 'This channel is enabled, but its provider setup is not complete yet.',
        noMethods: 'No payment methods are available for this currency yet. Switch currency or contact support.',
        currentStatus: 'Your account can buy export access. Access starts as soon as payment is confirmed.',
        planTitle: 'Choose a plan',
        methodTitle: 'Choose payment method',
        orderTitle: 'Order review',
        currency: 'Payment currency',
        recommended: 'Recommended',
        confirm: 'Confirm and pay',
        exchangeNote: 'Converted from {amount} at the current exchange rate. Final charge is confirmed on the payment page.',
        locked: 'The order amount is locked for 15 minutes after creation.',
        methodFallback: 'Choose an available payment method.',
        planCopy: {
          month: { label: 'Monthly', period: '30 days', description: 'Best for short projects and one-off delivery.' },
          year: { label: 'Annual', period: '365 days', description: 'A year of access for about two monthly cards.' },
          lifetime: { label: 'Lifetime', period: 'Lifetime', description: 'One payment, long-term exports unlocked.' }
        }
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
  const selectedPlan = PRICE_OPTIONS[currency].find((option) => option.id === priceId) ?? PRICE_OPTIONS[currency][0];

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
      } else if (payment.action.type === 'FORM_POST') {
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = payment.action.url;
        form.style.display = 'none';
        for (const [name, value] of Object.entries(payment.action.fields)) {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = name;
          input.value = value;
          form.append(input);
        }
        document.body.append(form);
        form.submit();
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

      <p className="auth-page__notice">{text.currentStatus}</p>

      <section className="account-block" aria-labelledby="billing-plan-title">
        <div className="account-block__head">
          <h2 id="billing-plan-title">{text.planTitle}</h2>
          <div className="auth-field billing-currency-field">
            <Label htmlFor="billing-currency">{text.currency}</Label>
            <Select value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
              <SelectTrigger id="billing-currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CNY">CNY</SelectItem>
                <SelectItem value="USD">USD</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="billing-plan-grid" role="radiogroup" aria-labelledby="billing-plan-title">
          {PRICE_OPTIONS[currency].map((option) => {
            const selected = option.id === priceId;
            const plan = text.planCopy[option.plan];
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="billing-plan-card"
                onClick={() =>
                  setPriceIdByCurrency((current) => ({ ...current, [currency]: option.id as CreatePaymentRequest['priceId'] }))
                }
              >
                <span className="billing-plan-card__head">
                  <strong>{plan.label}</strong>
                  {option.recommended ? <em>{text.recommended}</em> : null}
                </span>
                <span className="billing-plan-card__price">{formatMoney(currency, option.amountMinor, language)}</span>
                <span className="billing-plan-card__period">{plan.period}</span>
                <span className="billing-plan-card__description">{plan.description}</span>
                {currency !== 'CNY' ? (
                  <span className="billing-plan-card__exchange">
                    {text.exchangeNote.replace('{amount}', option.cnyAmount)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="account-block" aria-labelledby="billing-method-title" aria-busy={busy}>
        <h2 id="billing-method-title">{text.methodTitle}</h2>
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
      </section>

      <section className="account-block billing-review" aria-labelledby="billing-review-title">
        <h2 id="billing-review-title">{text.orderTitle}</h2>
        <dl className="account-rows">
          <div>
            <dt>{text.planTitle}</dt>
            <dd>{text.planCopy[selectedPlan.plan].label}</dd>
            <dd>{text.planCopy[selectedPlan.plan].period}</dd>
          </div>
          <div>
            <dt>{text.currency}</dt>
            <dd>{currency}</dd>
            <dd>{formatMoney(currency, selectedPlan.amountMinor, language)}</dd>
          </div>
          <div>
            <dt>{text.methodTitle}</dt>
            <dd>{selectedMethod?.displayName ?? text.methodFallback}</dd>
            <dd>{selectedMethod ? selectedMethod.provider : ''}</dd>
          </div>
        </dl>
        {currency !== 'CNY' ? <p className="auth-field__hint">{text.exchangeNote.replace('{amount}', selectedPlan.cnyAmount)}</p> : null}
        <p className="auth-field__hint">{text.locked}</p>
        <Button type="button" disabled={!selectedMethod || busy} onClick={() => void submit()}>
          {busy ? copy.auth.shared.working : text.confirm}
        </Button>
      </section>
    </main>
  );
}

export function AlipayReturnPage({ copy, language }: { copy: AppCopy; language: Language }) {
  const { setLanguage } = useLanguage();
  const [params] = useSearchParams();
  const outTradeNo = params.get('out_trade_no');
  const tradeNo = params.get('trade_no');
  const totalAmount = params.get('total_amount');
  const status = params.get('trade_status');
  const text =
    language === 'zh'
      ? {
          title: '支付宝支付结果',
          description: '我们已经收到支付宝的同步返回。若订单状态未立即刷新，请稍后回到账户页查看。',
          order: '商户订单号',
          trade: '支付宝交易号',
          amount: '支付金额',
          status: '交易状态',
          pending: '等待异步通知确认',
          backBilling: '返回购买页',
          account: '查看账户'
        }
      : {
          title: 'Alipay payment result',
          description: 'Alipay sent the browser back. If access is not updated yet, check your account again in a moment.',
          order: 'Order ID',
          trade: 'Alipay trade ID',
          amount: 'Amount',
          status: 'Trade status',
          pending: 'Waiting for async confirmation',
          backBilling: 'Back to billing',
          account: 'View account'
        };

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

      <section className="account-block" aria-labelledby="alipay-return-title">
        <h2 id="alipay-return-title">{text.status}</h2>
        <dl className="account-rows">
          <div>
            <dt>{text.order}</dt>
            <dd>{outTradeNo ?? text.pending}</dd>
          </div>
          <div>
            <dt>{text.trade}</dt>
            <dd>{tradeNo ?? text.pending}</dd>
          </div>
          <div>
            <dt>{text.amount}</dt>
            <dd>{totalAmount ? `¥${totalAmount}` : text.pending}</dd>
          </div>
          <div>
            <dt>{text.status}</dt>
            <dd>{status ?? text.pending}</dd>
          </div>
        </dl>
        <div className="auth-form__actions">
          <Button asChild type="button" variant="secondary">
            <Link to="/billing">{text.backBilling}</Link>
          </Button>
          <Button asChild type="button">
            <Link to="/account">{text.account}</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
