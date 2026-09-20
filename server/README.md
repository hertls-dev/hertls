# hertls-api

The account server. Implements [`../AUTH_API.md`](../AUTH_API.md); the request and response shapes
are imported from [`../src/lib/auth/contract.ts`](../src/lib/auth/contract.ts) rather than restated,
so the client and the server cannot drift.

## First run

```bash
pnpm add -D wrangler @cloudflare/workers-types     # once, from the repo root
cd server
npx wrangler d1 create hertls                      # put the id in wrangler.toml
npx wrangler d1 migrations apply hertls --local
npx wrangler secret put CODE_PEPPER                # any long random string; never rotate casually
npx wrangler dev
```

Locally, put the secrets in `server/.dev.vars` instead — `wrangler dev` reads it at startup, so
the file has to exist *before* the process does:

```
CODE_PEPPER=…
ADMIN_TOKEN=…
ASSET_ORIGIN=http://localhost:5173
```

`ASSET_ORIGIN` is where the icon artwork is fetched from while building a bundle. In production it
is left unset, because the app and the API are one origin; in development they are two ports and
Vite is the one serving `/icons/`.

Rotating `CODE_PEPPER` invalidates every unredeemed card, because the stored `code_hash` cannot be
recomputed without it. Treat it as permanent.

## The first superuser

`ADMIN_TOKEN` is not an account. It is the bootstrap and the CLI's credential; the operator is a
normal account with `role = 'admin'`, and it is made by promoting one:

```bash
# 1. Register through the app like any other user.
# 2. Promote it, once, with the token:
node scripts/admin.mjs grant <username>
```

From then on that account can reach the admin routes with its own session — no token in a shell
history, and every action attributable to a person rather than to a shared secret.

Granting and demoting are reachable **only** with the bearer token, never with an admin session.
That is what makes lockout impossible: an admin cannot demote the last admin, or themselves,
because an admin cannot reach the role endpoint at all.

Being an operator is not an entitlement. It opens the minting surface and nothing else — the
paywall does not know the difference between an operator and anyone else, which keeps one rule
deciding who may export. Give the account a lifetime card if it should never hit the gate.

## Minting cards

```bash
npx wrangler secret put ADMIN_TOKEN     # no token set means no admin surface at all

export HERTLS_API=http://localhost:8787
export HERTLS_ADMIN_TOKEN=…

node scripts/admin.mjs mint --plan year --quantity 100 --origin https://hertls.app \
  --channel taobao > batches/2026-09-year-100.csv

node scripts/admin.mjs lookup 7K3M-9QRT-2XHV-8N4F
node scripts/admin.mjs delete 7K3M-9QRT-2XHV-8N4F
node scripts/admin.mjs revoke 7K3M-9QRT-2XHV-8N4F
```

Once an account has been granted, it can do all of the above from a browser session instead, and
`HERTLS_ADMIN_TOKEN` is only needed for granting.

Minting happens inside the Worker, not in the script — `CODE_PEPPER` never leaves the server, and
a script that hashed codes locally would have to hold it.

Cards come from a CSPRNG and are stored only as `HMAC-SHA256(code, CODE_PEPPER)`. **The plaintext
exists once, in that CSV.** There is no endpoint that reads a code back — not for support, not for
you. `lookup` answers with the card's status and a masked code, so a support transcript never
carries a working one.

The `url` column is what the printed QR code should encode: scanning it opens `/activate` with the
code already filled in.

Revoking a card stops it being redeemed. It does **not** withdraw an entitlement already granted by
it — that is a decision about a customer, not about a card, and joining the two would let a revoked
batch silently cut off people who paid.

Deleting a card is allowed only while it is unused (`status = 'unused'` and `used_count = 0`). It
removes the card permanently; a redeemed or already revoked card cannot be deleted.

`src/lib/activationCode.ts` is shared with the frontend so the check symbol means the same thing on
both sides. A server that minted with a different rule would issue cards the input rejects.

## Deploying

The app and the API are one Worker: `[assets]` serves the built site, `run_worker_first` gives
`/api/*` to the code, and unmatched paths fall back to the SPA so `/activate` and `/account` work
on a cold load. One origin is what lets the session cookie stay HttpOnly and SameSite=Lax.

```bash
npx wrangler login
npx wrangler d1 create hertls                      # put the id in wrangler.toml
npx wrangler d1 migrations apply hertls --remote
npx wrangler secret put CODE_PEPPER
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put RESEND_API_KEY             # optional; no key means no reset mail
npx wrangler secret put MAIL_FROM                  # e.g. Hertls <no-reply@example.com>

pnpm run release                                   # build, bundle, deploy
```

Production is a different database from the one `--local` uses, so the first operator has to be
registered and granted again there.

## What is deliberately absent

No seat cards, and no console for anything but cards. See the end of `../AUTH_API.md`.
