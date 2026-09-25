-- V1 payment foundation: channel switches, internal orders, payments, events and audit logs.
-- Provider credentials stay in Worker secrets; this table only stores safe routing metadata.

CREATE TABLE payment_channel_configs (
  id                   TEXT PRIMARY KEY,
  provider             TEXT NOT NULL,
  method               TEXT NOT NULL,
  market               TEXT NOT NULL,
  currency             TEXT NOT NULL,
  enabled              INTEGER NOT NULL DEFAULT 0,
  priority             INTEGER NOT NULL DEFAULT 100,
  display_name         TEXT NOT NULL,
  description          TEXT,
  icon                 TEXT,
  environment          TEXT NOT NULL DEFAULT 'sandbox',
  provider_merchant_id TEXT,
  created_by           TEXT,
  updated_by           TEXT,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  UNIQUE(provider, method, market, currency, environment)
);

CREATE TABLE payment_orders (
  id           TEXT PRIMARY KEY,
  account_id   TEXT NOT NULL REFERENCES accounts(id),
  price_id     TEXT NOT NULL,
  currency     TEXT NOT NULL,
  amount       INTEGER NOT NULL,
  status       TEXT NOT NULL,
  paid_at      TEXT,
  fulfilled_at TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX payment_orders_account_idx ON payment_orders(account_id, created_at DESC);

CREATE TABLE payments (
  id                    TEXT PRIMARY KEY,
  order_id              TEXT NOT NULL REFERENCES payment_orders(id),
  account_id            TEXT NOT NULL REFERENCES accounts(id),
  provider              TEXT NOT NULL,
  method                TEXT NOT NULL,
  provider_payment_id    TEXT,
  provider_order_id      TEXT,
  provider_session_id    TEXT,
  amount                INTEGER NOT NULL,
  currency              TEXT NOT NULL,
  status                TEXT NOT NULL,
  failure_code          TEXT,
  failure_message       TEXT,
  paid_at               TEXT,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
);
CREATE INDEX payments_order_idx ON payments(order_id);
CREATE INDEX payments_account_idx ON payments(account_id, created_at DESC);

CREATE TABLE payment_events (
  id                  TEXT PRIMARY KEY,
  provider            TEXT NOT NULL,
  provider_event_id   TEXT NOT NULL,
  provider_payment_id TEXT,
  event_type          TEXT NOT NULL,
  payload_hash        TEXT,
  status              TEXT NOT NULL,
  received_at         TEXT NOT NULL,
  processed_at        TEXT,
  error_message       TEXT,
  UNIQUE(provider, provider_event_id)
);

CREATE TABLE audit_logs (
  id            TEXT PRIMARY KEY,
  actor_id      TEXT,
  action        TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id   TEXT NOT NULL,
  before_json   TEXT,
  after_json    TEXT,
  ip            TEXT,
  user_agent    TEXT,
  created_at    TEXT NOT NULL
);
CREATE INDEX audit_logs_resource_idx ON audit_logs(resource_type, resource_id, created_at DESC);

INSERT INTO payment_channel_configs (
  id, provider, method, market, currency, enabled, priority, display_name, description,
  icon, environment, provider_merchant_id, created_by, updated_by, created_at, updated_at
) VALUES
  ('pch_stripe_card_usd_sandbox', 'STRIPE', 'CARD', 'GLOBAL', 'USD', 0, 10, 'Credit / Debit Card', 'Stripe Checkout card payments.', 'credit-card', 'sandbox', NULL, 'migration', 'migration', datetime('now'), datetime('now')),
  ('pch_stripe_apple_usd_sandbox', 'STRIPE', 'APPLE_PAY', 'GLOBAL', 'USD', 0, 20, 'Apple Pay', 'Apple Pay through Stripe Checkout.', 'apple', 'sandbox', NULL, 'migration', 'migration', datetime('now'), datetime('now')),
  ('pch_stripe_google_usd_sandbox', 'STRIPE', 'GOOGLE_PAY', 'GLOBAL', 'USD', 0, 30, 'Google Pay', 'Google Pay through Stripe Checkout.', 'wallet', 'sandbox', NULL, 'migration', 'migration', datetime('now'), datetime('now')),
  ('pch_wechat_cny_sandbox', 'WECHAT_PAY', 'WECHAT_PAY', 'CHINA', 'CNY', 0, 10, '微信支付', '微信支付 V1 通道。', 'wechat', 'sandbox', NULL, 'migration', 'migration', datetime('now'), datetime('now')),
  ('pch_alipay_cny_sandbox', 'ALIPAY', 'ALIPAY', 'CHINA', 'CNY', 0, 20, '支付宝', '支付宝 V1 通道。', 'alipay', 'sandbox', NULL, 'migration', 'migration', datetime('now'), datetime('now')),
  ('pch_unionpay_cny_sandbox', 'UNIONPAY', 'UNIONPAY', 'CHINA', 'CNY', 0, 30, '银行卡 / 银联', '银联与银行卡 V1 通道。', 'landmark', 'sandbox', NULL, 'migration', 'migration', datetime('now'), datetime('now'));
