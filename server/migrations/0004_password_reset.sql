-- Password reset tokens.
--
-- Stored hashed, like every other credential here: a database read must not hand someone a way
-- into an account. Single use, short lived, and invalidated as a set when one is spent, so a
-- string of reset requests cannot leave a trail of live links behind.
CREATE TABLE password_resets (
  id         TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX password_resets_account_idx ON password_resets (account_id) WHERE used_at IS NULL;
