import { mintRequest, roleRequest } from '../../src/lib/auth/contract';
import { mintBatch, toCsv } from '../../src/lib/auth/cards';
import { maskCode, normalizeCode } from '../../src/lib/activationCode';
import { hashCode, hashToken, timingSafeEqual } from './crypto';
import { ApiError, json, readCookie } from './http';
import type { Env } from './store';

/**
 * The operator's side: minting cards, looking one up, and taking one back or deleting one before
 * it is used.
 *
 * It is deliberately an API rather than a console. The console can come later and call this; what
 * cannot come later is the rule that the pepper never leaves the Worker, and a minting script run
 * from a laptop would have to hold it.
 */
export interface AdminEnv extends Env {
  /** `wrangler secret put ADMIN_TOKEN`. Absent means the admin surface does not exist. */
  ADMIN_TOKEN?: string;
}

const encoder = new TextEncoder();

/**
 * Two ways in, for two different callers.
 *
 * A signed-in account whose role is `admin` is the operator at a keyboard. The bearer token is the
 * CLI, and it is also the bootstrap: before the first grant there is no admin account that could
 * make one, so the token has to be able to do it alone.
 */
export async function requireAdmin(request: Request, env: AdminEnv): Promise<void> {
  const token = readCookie(request, 'hertls_session');
  if (token) {
    const row = await env.DB.prepare(
      `SELECT a.role FROM sessions s JOIN accounts a ON a.id = s.account_id
       WHERE s.refresh_token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND a.status = 'active'`
    )
      .bind(await hashToken(token), new Date().toISOString())
      .first<{ role: string }>();
    if (row?.role === 'admin') return;
  }

  const offered = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  // An unset token disables that route in rather than opening it. A deployment that forgot to set
  // one must not be a deployment where anyone can mint cards.
  if (!env.ADMIN_TOKEN) throw new ApiError('notFound');
  if (!timingSafeEqual(encoder.encode(offered), encoder.encode(env.ADMIN_TOKEN))) throw new ApiError('badCredentials');
}

/**
 * Promoting or demoting an operator, by the bearer token alone — never by an admin session.
 *
 * That restriction is what makes lockout impossible: an admin cannot demote the last admin, or
 * themselves, because an admin cannot reach this at all. The token always can, and the token is
 * held outside the account system entirely.
 */
export async function setRole(request: Request, env: AdminEnv, username: string): Promise<Response> {
  const offered = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!env.ADMIN_TOKEN) throw new ApiError('notFound');
  if (!timingSafeEqual(encoder.encode(offered), encoder.encode(env.ADMIN_TOKEN))) throw new ApiError('badCredentials');

  const { role } = roleRequest.parse(await request.json());
  const result = await env.DB.prepare("UPDATE accounts SET role = ? WHERE lower(username) = lower(?) AND status = 'active'")
    .bind(role, username)
    .run();
  if (result.meta.changes === 0) throw new ApiError('notFound');
  return json({ username, role });
}

/**
 * Mints a batch and answers with the CSV. This is the only response in the system that contains
 * plaintext codes, and it is not repeatable: the rows are hashed on the way into the database and
 * the plaintext is not kept anywhere on this side of the wire.
 */
export async function mint(request: Request, env: AdminEnv): Promise<Response> {
  await requireAdmin(request, env);
  const body = mintRequest.parse(await request.json());
  const batchId = `bat_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const days = body.plan === 'month' ? 30 : body.plan === 'year' ? 365 : null;

  await env.DB.prepare(
    'INSERT INTO code_batches (id, plan, duration_days, quantity, channel, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(batchId, body.plan, days, body.quantity, body.channel ?? null, body.note ?? null, 'admin', now)
    .run();

  const cards = mintBatch(body.quantity, body.origin.replace(/\/$/, ''));
  const inserts = await Promise.all(
    cards.map(async (card) =>
      env.DB.prepare(
        'INSERT INTO codes (id, batch_id, code_hash, plan, duration_days, redeemable_until, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(`cod_${crypto.randomUUID()}`, batchId, await hashCode(card.code, env.CODE_PEPPER), body.plan, days, body.redeemableUntil ?? null, now)
    )
  );
  // One batch, so a failure part way through does not leave half a print run in the database
  // while the CSV in your hand claims the whole one.
  await env.DB.batch(inserts);

  return new Response(toCsv(batchId, body.plan, cards), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${batchId}.csv"`
    }
  });
}

/**
 * Every batch, with how much of it has been redeemed.
 *
 * The count is computed rather than kept on the batch, because a stored counter and a set of
 * cards are two things that can disagree, and the cards are the ones that decide.
 */
export async function batches(request: Request, env: AdminEnv): Promise<Response> {
  await requireAdmin(request, env);
  const rows = await env.DB.prepare(
    `SELECT b.id, b.plan, b.quantity, b.channel, b.note, b.created_at,
            count(c.id) AS minted,
            sum(CASE WHEN c.used_count > 0 THEN 1 ELSE 0 END) AS redeemed,
            sum(CASE WHEN c.status = 'revoked' THEN 1 ELSE 0 END) AS revoked
       FROM code_batches b
       LEFT JOIN codes c ON c.batch_id = b.id
      GROUP BY b.id
      ORDER BY b.created_at DESC
      LIMIT 100`
  ).all();
  return json({ batches: rows.results });
}

/** What became of one card. Takes the code itself, because that is what a customer can tell you. */
export async function lookup(request: Request, env: AdminEnv, rawCode: string): Promise<Response> {
  await requireAdmin(request, env);
  const code = normalizeCode(rawCode);
  const row = await env.DB.prepare(
    `SELECT c.id, c.plan, c.status, c.used_count, c.max_activations, c.redeemable_until, c.created_at,
            b.channel, b.note,
            r.account_id, r.redeemed_at, r.granted_until
     FROM codes c
     JOIN code_batches b ON b.id = c.batch_id
     LEFT JOIN redemptions r ON r.code_id = c.id AND r.result = 'ok'
     WHERE c.code_hash = ?`
  )
    .bind(await hashCode(code, env.CODE_PEPPER))
    .first();

  if (!row) throw new ApiError('notFound');
  // Echoed masked even here. There is no reason for a support transcript to carry a working card.
  return json({ ...row, code: maskCode(code) });
}

/**
 * Takes a card back. A redeemed card's entitlement is not withdrawn by this — that is a separate
 * decision about a customer, not about a card, and conflating them would let a revoked batch
 * silently cut off people who paid.
 */
export async function revoke(request: Request, env: AdminEnv, rawCode: string): Promise<Response> {
  await requireAdmin(request, env);
  const result = await env.DB.prepare("UPDATE codes SET status = 'revoked' WHERE code_hash = ?")
    .bind(await hashCode(normalizeCode(rawCode), env.CODE_PEPPER))
    .run();
  if (result.meta.changes === 0) throw new ApiError('notFound');
  return json({ revoked: true });
}

/**
 * Permanently removes a card that has never been redeemed. The conditions live in the DELETE so
 * an in-flight redemption wins over an operator click rather than leaving a redeemed entitlement
 * without its source card.
 */
export async function deleteUnused(request: Request, env: AdminEnv, rawCode: string): Promise<Response> {
  await requireAdmin(request, env);
  const codeHash = await hashCode(normalizeCode(rawCode), env.CODE_PEPPER);
  const result = await env.DB.prepare("DELETE FROM codes WHERE code_hash = ? AND status = 'unused' AND used_count = 0")
    .bind(codeHash)
    .run();
  if (result.meta.changes === 0) {
    const row = await env.DB.prepare('SELECT id FROM codes WHERE code_hash = ?').bind(codeHash).first();
    if (!row) throw new ApiError('notFound');
    throw new ApiError('alreadyRedeemed');
  }
  return json({ deleted: true });
}
