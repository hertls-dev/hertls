-- P1: accounts, sessions, cards, and the two ledgers that make the gate auditable.
-- Matches AUTH_API.md. D1 is SQLite, so TIMESTAMPTZ is TEXT holding ISO-8601 UTC.

CREATE TABLE accounts (
  id                TEXT PRIMARY KEY,
  username          TEXT NOT NULL,
  email             TEXT,
  password_hash     TEXT NOT NULL,
  free_exports_used INTEGER NOT NULL DEFAULT 0,
  entitlement_until TEXT,
  is_lifetime       INTEGER NOT NULL DEFAULT 0,
  status            TEXT NOT NULL DEFAULT 'active',
  created_at        TEXT NOT NULL
);

-- Both columns are sign-in identifiers, so case must not open a second account on either.
CREATE UNIQUE INDEX accounts_username_key ON accounts (lower(username));
CREATE UNIQUE INDEX accounts_email_key ON accounts (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE sessions (
  id                 TEXT PRIMARY KEY,
  account_id         TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  device_label       TEXT,
  user_agent         TEXT,
  ip_first           TEXT,
  last_seen_at       TEXT NOT NULL,
  expires_at         TEXT NOT NULL,
  revoked_at         TEXT
);
CREATE INDEX sessions_account_idx ON sessions (account_id) WHERE revoked_at IS NULL;

CREATE TABLE code_batches (
  id            TEXT PRIMARY KEY,
  plan          TEXT NOT NULL,
  duration_days INTEGER,
  max_devices   INTEGER NOT NULL DEFAULT 3,
  quantity      INTEGER NOT NULL,
  channel       TEXT,
  note          TEXT,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE codes (
  id               TEXT PRIMARY KEY,
  batch_id         TEXT NOT NULL REFERENCES code_batches(id),
  -- HMAC-SHA256 with a pepper held outside the database. The plaintext is exported once at
  -- minting and never stored, so this table is not a stack of usable cards.
  code_hash        TEXT NOT NULL UNIQUE,
  plan             TEXT NOT NULL,
  duration_days    INTEGER,
  max_activations  INTEGER NOT NULL DEFAULT 1,
  used_count       INTEGER NOT NULL DEFAULT 0,
  redeemable_from  TEXT,
  redeemable_until TEXT,
  status           TEXT NOT NULL DEFAULT 'unused',
  created_at       TEXT NOT NULL
);

-- Every attempt, successful or not: this is what answers a support ticket.
CREATE TABLE redemptions (
  id            TEXT PRIMARY KEY,
  code_id       TEXT REFERENCES codes(id),
  account_id    TEXT REFERENCES accounts(id),
  result        TEXT NOT NULL,
  plan          TEXT,
  added_days    INTEGER,
  masked_code   TEXT,
  granted_until TEXT,
  ip            TEXT,
  redeemed_at   TEXT NOT NULL
);
CREATE INDEX redemptions_account_idx ON redemptions (account_id, redeemed_at DESC);

-- accounts.free_exports_used is a cache of this; this is the truth it is reconciled against.
CREATE TABLE export_events (
  id         TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  kind       TEXT NOT NULL,
  spec_hash  TEXT,
  created_at TEXT NOT NULL
);

-- Failed attempts only. Counted per (scope, subject) inside a rolling window.
CREATE TABLE rate_attempts (
  id         TEXT PRIMARY KEY,
  scope      TEXT NOT NULL,
  subject    TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX rate_attempts_lookup ON rate_attempts (scope, subject, created_at);
