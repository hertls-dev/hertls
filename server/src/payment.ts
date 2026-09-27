import {
  createPaymentRequestSchema,
  updatePaymentChannelRequestSchema,
  type PaymentChannel
} from '../../src/lib/payment/contract';
import { ApiError, clientAddress, json } from './http';
import type { Env } from './store';
import { requireAdmin, type AdminEnv } from './admin';

type Provider = PaymentChannel['provider'];

export interface PaymentEnv extends Env {
  STRIPE_CHECKOUT_URL?: string;
  WECHAT_PAY_URL?: string;
  ALIPAY_URL?: string;
  ALIPAY_APP_ID?: string;
  ALIPAY_PRIVATE_KEY?: string;
  ALIPAY_GATEWAY_URL?: string;
  ALIPAY_RETURN_URL?: string;
  ALIPAY_NOTIFY_URL?: string;
  UNIONPAY_URL?: string;
}

interface PaymentChannelRow {
  id: string;
  provider: Provider;
  method: PaymentChannel['method'];
  market: PaymentChannel['market'];
  currency: PaymentChannel['currency'];
  enabled: number;
  priority: number;
  display_name: string;
  description: string | null;
  icon: string | null;
  environment: PaymentChannel['environment'];
  provider_merchant_id: string | null;
  updated_at: string;
}

const PRICE_CATALOG = {
  pro_monthly_usd: { amount: 449, currency: 'USD', plan: 'month' },
  pro_yearly_usd: { amount: 899, currency: 'USD', plan: 'year' },
  pro_lifetime_usd: { amount: 1499, currency: 'USD', plan: 'lifetime' },
  pro_monthly_cny: { amount: 2990, currency: 'CNY', plan: 'month' },
  pro_yearly_cny: { amount: 5990, currency: 'CNY', plan: 'year' },
  pro_lifetime_cny: { amount: 9900, currency: 'CNY', plan: 'lifetime' }
} as const;

function iso(): string {
  return new Date().toISOString();
}

function asIso(value: string): string {
  return value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
}

function providerConfigured(env: PaymentEnv, provider: Provider): boolean {
  switch (provider) {
    case 'STRIPE':
      return Boolean(env.STRIPE_CHECKOUT_URL);
    case 'WECHAT_PAY':
      return Boolean(env.WECHAT_PAY_URL);
    case 'ALIPAY':
      return Boolean(env.ALIPAY_APP_ID && env.ALIPAY_PRIVATE_KEY && env.ALIPAY_GATEWAY_URL && env.ALIPAY_RETURN_URL && env.ALIPAY_NOTIFY_URL);
    case 'UNIONPAY':
      return Boolean(env.UNIONPAY_URL);
  }
}

function providerUrl(env: PaymentEnv, provider: Provider): string | null {
  switch (provider) {
    case 'STRIPE':
      return env.STRIPE_CHECKOUT_URL ?? null;
    case 'WECHAT_PAY':
      return env.WECHAT_PAY_URL ?? null;
    case 'ALIPAY':
      return env.ALIPAY_URL ?? null;
    case 'UNIONPAY':
      return env.UNIONPAY_URL ?? null;
  }
}

function alipayTimestamp(now = new Date()): string {
  const china = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${china.getUTCFullYear()}-${pad(china.getUTCMonth() + 1)}-${pad(china.getUTCDate())} ${pad(china.getUTCHours())}:${pad(china.getUTCMinutes())}:${pad(china.getUTCSeconds())}`;
}

function pemBody(pem: string): ArrayBuffer {
  const normalized = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

function signContent(fields: Record<string, string>): string {
  return Object.keys(fields)
    .filter((key) => fields[key] !== '' && key !== 'sign')
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join('&');
}

async function rsa2Sign(privateKeyPem: string, content: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemBody(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(content));
  const bytes = new Uint8Array(signature);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function planName(plan: string): string {
  switch (plan) {
    case 'month':
      return 'Hertls 月卡';
    case 'year':
      return 'Hertls 年卡';
    case 'lifetime':
      return 'Hertls 永久卡';
    default:
      return 'Hertls 导出权益';
  }
}

async function alipayPagePay(env: PaymentEnv, orderId: string, price: { amount: number; currency: string; plan: string }): Promise<{ url: string; fields: Record<string, string> } | null> {
  if (!env.ALIPAY_APP_ID || !env.ALIPAY_PRIVATE_KEY || !env.ALIPAY_GATEWAY_URL || !env.ALIPAY_RETURN_URL || !env.ALIPAY_NOTIFY_URL) return null;
  const fields: Record<string, string> = {
    app_id: env.ALIPAY_APP_ID,
    method: 'alipay.trade.page.pay',
    format: 'json',
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp: alipayTimestamp(),
    version: '1.0',
    return_url: env.ALIPAY_RETURN_URL,
    notify_url: env.ALIPAY_NOTIFY_URL,
    biz_content: JSON.stringify({
      out_trade_no: orderId,
      total_amount: (price.amount / 100).toFixed(2),
      subject: planName(price.plan),
      product_code: 'FAST_INSTANT_TRADE_PAY'
    })
  };
  fields.sign = await rsa2Sign(env.ALIPAY_PRIVATE_KEY, signContent(fields));
  return { url: env.ALIPAY_GATEWAY_URL, fields };
}

function toChannel(env: PaymentEnv, row: PaymentChannelRow): PaymentChannel {
  return {
    id: row.id,
    provider: row.provider,
    method: row.method,
    market: row.market,
    currency: row.currency,
    enabled: row.enabled === 1,
    priority: row.priority,
    displayName: row.display_name,
    description: row.description,
    icon: row.icon,
    environment: row.environment,
    providerMerchantId: row.provider_merchant_id,
    configured: providerConfigured(env, row.provider),
    updatedAt: asIso(row.updated_at)
  };
}

async function loadChannel(env: PaymentEnv, id: string): Promise<PaymentChannelRow | null> {
  return env.DB.prepare('SELECT * FROM payment_channel_configs WHERE id = ?').bind(id).first<PaymentChannelRow>();
}

export async function paymentMethods(request: Request, env: PaymentEnv): Promise<Response> {
  const url = new URL(request.url);
  const currency = url.searchParams.get('currency');
  const market = url.searchParams.get('market');
  const rows = await env.DB.prepare(
    `SELECT * FROM payment_channel_configs
      WHERE enabled = 1
        AND (?1 IS NULL OR currency = ?1)
        AND (?2 IS NULL OR market = ?2)
      ORDER BY priority ASC, display_name ASC`
  )
    .bind(currency, market)
    .all<PaymentChannelRow>();

  return json({
    methods: rows.results.map((row) => {
      const channel = toChannel(env, row);
      return {
        provider: channel.provider,
        method: channel.method,
        market: channel.market,
        currency: channel.currency,
        priority: channel.priority,
        displayName: channel.displayName,
        description: channel.description,
        icon: channel.icon,
        configured: channel.configured
      };
    })
  });
}

export async function adminPaymentChannels(request: Request, env: PaymentEnv & AdminEnv): Promise<Response> {
  await requireAdmin(request, env);
  const rows = await env.DB.prepare('SELECT * FROM payment_channel_configs ORDER BY market, currency, priority, display_name').all<PaymentChannelRow>();
  return json({ channels: rows.results.map((row) => toChannel(env, row)) });
}

export async function updatePaymentChannel(request: Request, env: PaymentEnv & AdminEnv, id: string): Promise<Response> {
  await requireAdmin(request, env);
  const before = await loadChannel(env, id);
  if (!before) throw new ApiError('notFound');

  const body = updatePaymentChannelRequestSchema.parse(await request.json());
  const actor = request.headers.get('x-hertls-actor') ?? 'admin';
  const next = {
    enabled: body.enabled === undefined ? before.enabled : body.enabled ? 1 : 0,
    priority: body.priority ?? before.priority,
    displayName: body.displayName ?? before.display_name,
    description: body.description === undefined ? before.description : body.description
  };

  await env.DB.prepare(
    `UPDATE payment_channel_configs
        SET enabled = ?, priority = ?, display_name = ?, description = ?, updated_by = ?, updated_at = ?
      WHERE id = ?`
  )
    .bind(next.enabled, next.priority, next.displayName, next.description, actor, iso(), id)
    .run();

  const after = (await loadChannel(env, id))!;
  await env.DB.prepare(
    `INSERT INTO audit_logs (id, actor_id, action, resource_type, resource_id, before_json, after_json, ip, user_agent, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      crypto.randomUUID(),
      actor,
      before.enabled !== after.enabled ? (after.enabled ? 'PAYMENT_CHANNEL_ENABLED' : 'PAYMENT_CHANNEL_DISABLED') : 'PAYMENT_CHANNEL_UPDATED',
      'payment_channel',
      id,
      JSON.stringify(toChannel(env, before)),
      JSON.stringify(toChannel(env, after)),
      clientAddress(request),
      request.headers.get('user-agent') ?? null,
      iso()
    )
    .run();

  return json(toChannel(env, after));
}

export async function createPayment(request: Request, env: PaymentEnv, accountId: string): Promise<Response> {
  const body = createPaymentRequestSchema.parse(await request.json());
  const price = PRICE_CATALOG[body.priceId];
  if (!price) throw new ApiError('paymentPriceInvalid');

  const channel = await env.DB.prepare(
    `SELECT * FROM payment_channel_configs
      WHERE provider = ? AND method = ? AND currency = ? AND enabled = 1
      ORDER BY priority ASC
      LIMIT 1`
  )
    .bind(body.provider, body.method, price.currency)
    .first<PaymentChannelRow>();
  if (!channel) throw new ApiError('paymentMethodDisabled');

  const orderId = `ord_${crypto.randomUUID()}`;
  const paymentId = `pay_${crypto.randomUUID()}`;
  const now = iso();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO payment_orders (id, account_id, price_id, currency, amount, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(orderId, accountId, body.priceId, price.currency, price.amount, 'PENDING', now, now),
    env.DB.prepare(
      `INSERT INTO payments (id, order_id, account_id, provider, method, amount, currency, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(paymentId, orderId, accountId, body.provider, body.method, price.amount, price.currency, 'CREATED', now, now)
  ]);

  if (body.provider === 'ALIPAY') {
    const form = await alipayPagePay(env, orderId, price);
    if (!form) {
      await env.DB.prepare('UPDATE payments SET status = ?, failure_code = ?, failure_message = ?, updated_at = ? WHERE id = ?')
        .bind('FAILED', 'CONFIG_REQUIRED', 'Alipay application credentials are not configured.', iso(), paymentId)
        .run();
      return json({
        orderId,
        paymentId,
        status: 'FAILED',
        action: { type: 'CONFIG_REQUIRED', provider: body.provider }
      });
    }
    await env.DB.prepare('UPDATE payments SET status = ?, updated_at = ? WHERE id = ?').bind('PENDING', iso(), paymentId).run();
    return json({ orderId, paymentId, status: 'PENDING', action: { type: 'FORM_POST', url: form.url, fields: form.fields } });
  }

  const url = providerUrl(env, body.provider);
  if (!url) {
    await env.DB.prepare('UPDATE payments SET status = ?, failure_code = ?, failure_message = ?, updated_at = ? WHERE id = ?')
      .bind('FAILED', 'CONFIG_REQUIRED', 'Provider checkout URL is not configured.', iso(), paymentId)
      .run();
    return json({
      orderId,
      paymentId,
      status: 'FAILED',
      action: { type: 'CONFIG_REQUIRED', provider: body.provider }
    });
  }

  await env.DB.prepare('UPDATE payments SET status = ?, updated_at = ? WHERE id = ?').bind('PENDING', iso(), paymentId).run();
  const redirect = new URL(url);
  redirect.searchParams.set('orderId', orderId);
  redirect.searchParams.set('paymentId', paymentId);
  redirect.searchParams.set('amount', String(price.amount));
  redirect.searchParams.set('currency', price.currency);
  return json({ orderId, paymentId, status: 'PENDING', action: { type: 'REDIRECT', url: redirect.toString() } });
}
