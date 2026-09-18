-- A role on the account, so the operator is a person who signs in rather than a shared token.
--
-- ADMIN_TOKEN does not go away: it is what the CLI and any future automation use, and it is the
-- bootstrap path — the first superuser is granted with the token, because before that grant there
-- is nobody who could sign in and do it.
ALTER TABLE accounts ADD COLUMN role TEXT NOT NULL DEFAULT 'user';

-- Rare and always by exact value, so a partial index over just the admins stays tiny.
CREATE INDEX accounts_admin_idx ON accounts (role) WHERE role = 'admin';
