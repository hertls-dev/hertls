# Accounts, cards and the export gate

The frontend is written against this contract and ships a stand-in that implements it in the
browser (`src/lib/auth/client.ts`). Swapping the stand-in for the real server is a change to that
one file — everything else already speaks what is below.

The request and response shapes are not described here twice. They live in
[`src/lib/auth/contract.ts`](src/lib/auth/contract.ts) as zod schemas, and that file carries
type-level assertions that fail the build if a schema stops matching the model the app renders.
Import it on the server too; a contract that exists in two places is a contract that will drift.

---

## The three layers, kept apart

| Layer | What it answers | Where it lives |
|---|---|---|
| Identity | who this is | `accounts` |
| Credential | how they prove it | `accounts.password_hash`, `sessions` |
| Entitlement | what they may do, until when | `codes`, `redemptions`, `accounts.entitlement_until` |

Cards, activation codes and device binding are all the third layer. There is one code model, not
three.

---

## Endpoints

| Method | Path | Body / result | Notes |
|---|---|---|---|
| `POST` | `/auth/register` | `registerRequest` → `AuthSnapshot` | No card. Starts on the free quota. |
| `POST` | `/auth/redeem-register` | `registerWithCodeRequest` → `RedeemResult` | **One transaction.** See below. |
| `POST` | `/auth/login` | `loginRequest` → `AuthSnapshot` | |
| `POST` | `/auth/refresh` | — → tokens | Rotates; the old refresh token dies on use. |
| `POST` | `/auth/logout` | `{ all?: boolean }` → `204` | |
| `POST` | `/auth/forgot` | `forgotRequest` → `204` | Always 204. See below. |
| `POST` | `/auth/reset` | `resetRequest` → `204` | Single use; revokes every session. |
| `GET` | `/auth/username-available` | `?username=` → `{ available: boolean }` | Boolean only. |
| `GET` | `/me` | — → `AuthSnapshot` | |
| `POST` | `/auth/password` | `changePasswordRequest` → `AuthSnapshot` | Revokes every other session. |
| `POST` | `/auth/email` | `changeEmailRequest` → `AuthSnapshot` | Re-authenticates first. |
| `DELETE` | `/me` | — → `204` | Anonymises; see below. |
| `POST` | `/codes/redeem` | `redeemRequest` → `RedeemResult` | Signed in. Renewal path. |
| `DELETE` | `/me/sessions/:id` | — → `AuthSnapshot` | |
| `DELETE` | `/me/sessions` | — → `AuthSnapshot` | All but the current one. |
| `POST` | `/export/bundle` | `exportRequest` → `application/zip` | The only paid action. |
| `POST` | `/admin/batches` | `mintRequest` → `text/csv` | Mints a batch. The CSV is the only copy. |
| `GET` | `/admin/batches` | — → `{ batches }` | Redeemed counts are computed, not stored. |
| `GET` | `/admin/codes/:code` | — → status | Masked code in the reply. |
| `DELETE` | `/admin/codes/:code` | — → `{ deleted }` | Permanently removes an unused card only. |
| `POST` | `/admin/codes/:code/revoke` | — → `{ revoked }` | Stops redemption; keeps entitlements. |
| `POST` | `/admin/accounts/:username/role` | `roleRequest` → `{ username, role }` | **Bearer token only.** |

The admin routes accept either a signed-in account with `role = 'admin'` or
`Authorization: Bearer <ADMIN_TOKEN>`, compared in constant time. With no `ADMIN_TOKEN` configured
the token path answers `404` — a deployment that forgot to set one must not be a deployment where
anyone can mint cards.

The role route is the exception: it takes the bearer token and nothing else. An admin therefore
cannot demote the last admin or themselves, and the first operator can be created before any
operator exists. `role` is a permission, not an entitlement — an operator who should never meet the
paywall is given a lifetime card, so one rule keeps deciding who may export.

Errors are `{ error, retryAfter? }` with the status in `ERROR_STATUS`. `notFound` is returned for
a code that was never issued **and** one that was revoked; telling those apart is a probe.

### Why registration and redemption are one call

Splitting them into "is this code good?" then "now make an account" publishes an endpoint whose
only job is confirming that a code exists — which is the question an enumeration attack asks. One
transaction: validate the code, create the account, attach the entitlement, or write nothing.

The client already blocks malformed codes locally (`inspectCode`), so a wasted form submission
means a genuinely bad card, not a typo.

---

## `POST /export/bundle` — the one that has to be right

The bundle is assembled **server-side**. A quota enforced in front of a bundle the browser built
is decoration: anyone can open devtools and take it. Assembly is a pure function of the token
library, so moving it is cheap, and it is the only thing that makes the gate real.

```
BEGIN
  SELECT ... FROM accounts WHERE id = $1 FOR UPDATE
  IF is_lifetime OR now() < entitlement_until  → kind := 'paid'
  ELSIF free_exports_used < 3                  → free_exports_used += 1; kind := 'free'
  ELSE                                          → ROLLBACK; 429 { error: 'rateLimited' }
  INSERT INTO export_events (account_id, kind, spec_hash)
COMMIT
→ assemble zip, 200
```

`FOR UPDATE` is not optional. Without it, three tabs submitting together each read
`free_exports_used = 2` and all three are allowed.

---

## Password reset

`POST /auth/forgot` answers `204` every time: account found or not, email on file or not, mail
provider up or down. Anything else turns it into a way of asking whether an account exists, which
the sign-in form is already careful not to answer.

Tokens are stored hashed, expire in an hour, and are single use. Asking for a new one invalidates
the ones before it, so a string of requests does not leave a trail of live links. Spending one
signs **every** session out — whoever was holding one is not necessarily the person who just
proved they can read the mailbox.

Mail goes through Resend (`RESEND_API_KEY`, `MAIL_FROM`). With no key configured nothing is sent
and the endpoint still answers `204`, so a deployment without mail is one where reset links
silently never arrive. The warning in the Worker log is the only way to notice — check for it
after deploying.

## Entitlement rules

- Free quota is **3 exports for the life of the account**, not per period. A lapsed paid account
  does not get them back — which is exactly why the counter lives here and not in the browser.
- Dated cards **add** to whatever remains: `until := max(now, until) + plan_days`. Redeeming early
  never costs the buyer days they already hold.
- A lifetime card ends the clock and keeps no remainder.
- A dated card redeemed onto a lifetime account is **refused and not consumed**. Say so in the
  response so the buyer knows the card is still worth something.
- Expiry drops to read-only: everything stays editable, only exporting stops. Nothing is deleted.

## Code format

Sixteen Crockford Base32 symbols, printed `XXXX-XXXX-XXXX-XXXX`. Fifteen carry 75 bits of payload;
the sixteenth is a position-weighted mod-32 check symbol, so a mistyped or transposed code fails in
the input rather than spending one of five attempts an hour. `I`/`L` fold to `1` and `O` to `0` on
the way in. Generation and validation share `src/lib/activationCode.ts` — the server must mint with
the same rule or the check symbol means nothing.

Codes are stored as `HMAC-SHA256(code, pepper)` with the pepper outside the database. The plaintext
is exported once at minting and never again; a leaked dump is not a stack of usable cards.

Mint from a CSPRNG. Never sequentially.

---

## Schema

```sql
CREATE TABLE accounts (
  id                TEXT PRIMARY KEY,
  username          TEXT NOT NULL,
  email             TEXT,
  password_hash     TEXT NOT NULL,           -- argon2id
  free_exports_used INTEGER NOT NULL DEFAULT 0,
  entitlement_until TIMESTAMPTZ,
  is_lifetime       BOOLEAN NOT NULL DEFAULT FALSE,
  status            TEXT NOT NULL DEFAULT 'active',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Both are sign-in identifiers, so both must be unique, and case must not create a second account.
CREATE UNIQUE INDEX accounts_username_key ON accounts (lower(username));
CREATE UNIQUE INDEX accounts_email_key    ON accounts (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE sessions (
  id                 TEXT PRIMARY KEY,
  account_id         TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL,
  device_label       TEXT,
  user_agent         TEXT,
  ip_first           INET,
  last_seen_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at         TIMESTAMPTZ NOT NULL,
  revoked_at         TIMESTAMPTZ
);

CREATE TABLE code_batches (
  id            TEXT PRIMARY KEY,
  plan          TEXT NOT NULL,
  duration_days INTEGER,                     -- NULL for lifetime
  max_devices   INTEGER NOT NULL DEFAULT 3,
  quantity      INTEGER NOT NULL,
  channel       TEXT,
  note          TEXT,
  created_by    TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE codes (
  id               TEXT PRIMARY KEY,
  batch_id         TEXT NOT NULL REFERENCES code_batches(id),
  code_hash        TEXT NOT NULL UNIQUE,     -- HMAC-SHA256; plaintext is never stored
  plan             TEXT NOT NULL,
  duration_days    INTEGER,
  max_activations  INTEGER NOT NULL DEFAULT 1,
  used_count       INTEGER NOT NULL DEFAULT 0,
  redeemable_from  TIMESTAMPTZ,
  redeemable_until TIMESTAMPTZ,
  status           TEXT NOT NULL DEFAULT 'unused',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every attempt, successful or not. This is what answers a support ticket.
CREATE TABLE redemptions (
  id           TEXT PRIMARY KEY,
  code_id      TEXT REFERENCES codes(id),
  account_id   TEXT REFERENCES accounts(id),
  result       TEXT NOT NULL,
  granted_until TIMESTAMPTZ,
  ip           INET,
  redeemed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The ledger the free counter is reconciled against; accounts.free_exports_used is a cache of it.
CREATE TABLE export_events (
  id         TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  kind       TEXT NOT NULL,                  -- 'free' | 'paid'
  spec_hash  TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Deleting an account

Anonymise, do not erase: release the username, clear the email, rotate the password hash to an
unusable value, revoke every session — and **keep `redemptions` and `export_events`**. Otherwise
deleting an account launders a spent card back into sellable stock, and the export ledger stops
reconciling.

---

## Rate limits

Per hour, keyed on IP **and** account together. Values in `RATE_LIMITS`.

| Endpoint | Attempts |
|---|---|
| `/codes/redeem`, `/auth/redeem-register` | 5 |
| `/auth/password`, `/auth/email` | 5 |
| `/auth/login` | 10 |
| `/auth/username-available` | 30 |

Count failures, not successes. Return `retryAfter` in seconds so the page can name a number.

---

## Not in P1

One code, many seats (`max_activations > 1`) is modelled in the schema and refused by the API:
team cards complicate refunds, ownership and seat recovery, and nothing needs them yet. Password
reset by email, and the admin console for minting and revoking batches, are the next two pieces.
