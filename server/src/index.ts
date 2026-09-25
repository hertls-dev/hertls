import {
  changeEmailRequest,
  changePasswordRequest,
  exportRequest,
  forgotRequest,
  resetRequest,
  loginRequest,
  redeemRequest,
  registerRequest,
  registerWithCodeRequest,
  usernameSchema
} from '../../src/lib/auth/contract';
import { applyPlan, deriveAccess } from '../../src/lib/auth/entitlement';
import { maskCode, normalizeCode } from '../../src/lib/activationCode';
import type { TokenLibrary } from '../../src/domain/types';
import { looksLikeTokenLibrary } from '../../src/domain/tokenLibrary';
import type { IconArtwork } from '../../src/lib/iconCatalog';
import { createFigmaExportFiles } from '../../src/lib/figmaDtcg';
import { createStylesExportFile } from '../../src/lib/figmaStyles';
import { createComponentsExportFile } from '../../src/lib/figmaComponents';
import { createIconsExportFile, type LoadIconArtwork } from '../../src/lib/figmaIcons';
import { buildZip, jsonEntries } from '../../src/lib/zip';
import { hashCode, hashPassword, hashToken, randomToken, verifyPassword } from './crypto';
import { batches, deleteUnused, lookup, mint, revoke, setRole, type AdminEnv } from './admin';
import { sendPasswordReset, type MailEnv } from './mail';
import { adminPaymentChannels, createPayment, paymentMethods, updatePaymentChannel, type PaymentEnv } from './payment';
import { ApiError, clearedCookie, clientAddress, failure, json, readCookie, sessionCookie } from './http';
import {
  clearFailures,
  findByIdentifier,
  guardRate,
  loadAccountRow,
  recordFailure,
  snapshotFor,
  toAccount,
  type Env
} from './store';

const SESSION_DAYS_REMEMBERED = 90;
const SESSION_DAYS_TRANSIENT = 1;
const MAX_DEVICES = 3;
const DUMMY_PASSWORD_HASH = 'pbkdf2$100000$U89mEixb5hK8ASqtMAnHeg==$bl3ucgwAryyEuCQVO/e+QKNrhW4i1OYMAr92/r6xIZc=';

function iso(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString();
}

/** What the device list shows. Derived, not asked for: the browser will not tell the truth if asked. */
function describeDevice(request: Request): { label: string; agent: string } {
  const ua = request.headers.get('user-agent') ?? '';
  const label = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Browser';
  const agent = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return { label, agent };
}

async function openSession(env: Env, request: Request, accountId: string, remember: boolean): Promise<{ token: string; id: string; maxAge: number }> {
  const token = randomToken();
  const id = crypto.randomUUID();
  const days = remember ? SESSION_DAYS_REMEMBERED : SESSION_DAYS_TRANSIENT;
  const { label, agent } = describeDevice(request);

  // The oldest session goes rather than the newest being refused. Someone signing in on a fourth
  // device wants to be signed in on it; a refusal here would strand them with no way to say so.
  const live = await env.DB.prepare(
    'SELECT id FROM sessions WHERE account_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_seen_at DESC'
  )
    .bind(accountId, iso())
    .all<{ id: string }>();
  const surplus = live.results.slice(MAX_DEVICES - 1);
  if (surplus.length > 0) {
    await env.DB.prepare(
      `UPDATE sessions SET revoked_at = ? WHERE id IN (${surplus.map(() => '?').join(',')})`
    )
      .bind(iso(), ...surplus.map((session) => session.id))
      .run();
  }

  await env.DB.prepare(
    'INSERT INTO sessions (id, account_id, refresh_token_hash, device_label, user_agent, ip_first, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(id, accountId, await hashToken(token), label, agent, clientAddress(request), iso(), iso(days))
    .run();

  return { token, id, maxAge: days * 86_400 };
}

type AccountRow = NonNullable<Awaited<ReturnType<typeof loadAccountRow>>>;

async function requireSession(env: Env, request: Request): Promise<{ row: AccountRow; sessionId: string }> {
  const token = readCookie(request, 'hertls_session');
  if (!token) throw new ApiError('badCredentials');
  const session = await env.DB.prepare(
    'SELECT id, account_id FROM sessions WHERE refresh_token_hash = ? AND revoked_at IS NULL AND expires_at > ?'
  )
    .bind(await hashToken(token), iso())
    .first<{ id: string; account_id: string }>();
  if (!session) throw new ApiError('badCredentials');

  const row = await loadAccountRow(env, session.account_id);
  if (!row) throw new ApiError('badCredentials');
  await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').bind(iso(), session.id).run();
  return { row, sessionId: session.id };
}

async function createAccount(env: Env, username: string, password: string, email: string | null): Promise<string> {
  const id = `acc_${crypto.randomUUID()}`;
  try {
    await env.DB.prepare(
      'INSERT INTO accounts (id, username, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(id, username, email, await hashPassword(password), iso())
      .run();
  } catch (error) {
    // The unique indexes are the arbiter, not a prior SELECT: two sign-ups racing for one name
    // would both pass a check-then-insert.
    const message = String(error);
    if (message.includes('accounts_email_key')) throw new ApiError('emailTaken');
    if (message.includes('accounts_username_key')) throw new ApiError('usernameTaken');
    throw error;
  }
  return id;
}

/**
 * Redeeming a card. The guard clauses are ordered so that nothing is written until every one of
 * them has passed, and the `used_count` update carries its own precondition — two tabs submitting
 * the same code cannot both see `used_count < max_activations` and both win.
 */
async function redeemCode(env: Env, request: Request, accountRow: AccountRow, rawCode: string, scope: 'POST /codes/redeem' | 'POST /auth/redeem-register') {
  const address = clientAddress(request);
  await guardRate(env, scope, address);

  const code = normalizeCode(rawCode);
  const card = await env.DB.prepare('SELECT * FROM codes WHERE code_hash = ?')
    .bind(await hashCode(code, env.CODE_PEPPER))
    .first<{
      id: string;
      plan: 'month' | 'year' | 'lifetime';
      duration_days: number | null;
      max_activations: number;
      used_count: number;
      redeemable_from: string | null;
      redeemable_until: string | null;
      status: string;
    }>();

  async function reject(code: ConstructorParameters<typeof ApiError>[0]): Promise<never> {
    await recordFailure(env, scope, address);
    await env.DB.prepare('INSERT INTO redemptions (id, account_id, result, ip, redeemed_at) VALUES (?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), accountRow.id, code, address, iso())
      .run();
    throw new ApiError(code);
  }

  // One answer for a card that was never issued and one that was revoked: a client able to tell
  // them apart is a client able to enumerate the issued ones.
  if (!card || card.status === 'revoked') await reject('notFound');
  if (card!.redeemable_until && card!.redeemable_until < iso()) await reject('windowExpired');
  if (card!.redeemable_from && card!.redeemable_from > iso()) await reject('windowExpired');
  if (card!.used_count >= card!.max_activations) await reject('alreadyRedeemed');
  // Refused before anything is written, and the card is left unspent — someone who already owns
  // the product forever has not burned their gift by trying it.
  if (accountRow.is_lifetime === 1) throw new ApiError('alreadyLifetime');

  const claimed = await env.DB.prepare('UPDATE codes SET used_count = used_count + 1, status = ? WHERE id = ? AND used_count < max_activations')
    .bind('redeemed', card!.id)
    .run();
  if (claimed.meta.changes === 0) await reject('alreadyRedeemed');

  const updated = applyPlan(toAccount(accountRow), card!.plan);
  await env.DB.prepare('UPDATE accounts SET entitlement_until = ?, is_lifetime = ?, current_plan = ? WHERE id = ?')
    .bind(updated.entitlementUntil, updated.isLifetime ? 1 : 0, updated.plan, accountRow.id)
    .run();
  await env.DB.prepare(
    'INSERT INTO redemptions (id, code_id, account_id, result, plan, added_days, masked_code, granted_until, ip, redeemed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(crypto.randomUUID(), card!.id, accountRow.id, 'ok', card!.plan, card!.duration_days, maskCode(code), updated.entitlementUntil, address, iso())
    .run();
  await clearFailures(env, scope, address);

  return { account: updated, plan: card!.plan, grantedUntil: updated.entitlementUntil };
}

/**
 * The bundle is assembled here, from a library the client posts, and the quota is spent in the
 * same request. That is the whole point: a gate in front of files the browser already built is
 * decoration, and this is the only arrangement where refusing actually withholds something.
 */
async function exportBundle(env: Env, request: Request): Promise<Response> {
  const { row } = await requireSession(env, request);
  const body = exportRequest.parse(await request.json());
  // Checked before anything else happens. A payload that is not a library used to reach the
  // builders and fail there as a 500, after the quota had already been spent.
  if (!looksLikeTokenLibrary(body.library)) throw new ApiError('malformedLibrary');
  const library: TokenLibrary = body.library;

  const access = deriveAccess(toAccount(row));
  if (!access.canExport) throw new ApiError('rateLimited');

  /**
   * The artwork is 4.3MB across seven files — too much for a Worker bundle, and not something the
   * client should upload on every export either. It is published as a static asset beside the app
   * and fetched from this same origin, so the server still assembles every byte of the bundle.
   */
  const loadArtwork: LoadIconArtwork = async (setId, weightId) => {
    const response = await fetch(new URL(`/icons/${setId}-${weightId}.json`, env.ASSET_ORIGIN ?? request.url), {
      // The files are immutable once built, so the colo cache answers almost every export.
      cf: { cacheEverything: true, cacheTtl: 86_400 }
    });
    if (!response.ok) throw new Error(`No icon artwork for ${setId} ${weightId} at ${env.ASSET_ORIGIN ?? 'this origin'} (${response.status})`);
    return (await response.json()) as IconArtwork;
  };

  /**
   * Built before it is charged for.
   *
   * The spend used to come first, which meant any failure in assembly — a malformed library, a
   * missing artwork file, a bad deploy — took an export off the account and returned nothing. The
   * claim is now the last thing before the response, so the two ways this can go wrong are: the
   * bundle fails and costs nothing, or two tabs race and exactly one of them is refused before
   * either is charged.
   */
  const archive = buildZip(
    jsonEntries([
      ...createFigmaExportFiles(library),
      createStylesExportFile(library),
      createComponentsExportFile(library),
      await createIconsExportFile(library, loadArtwork)
    ])
  );

  if (access.state === 'free_active') {
    // The precondition is the lock. Three tabs posting together each read the same count; only
    // the one whose UPDATE still matches the value it read is allowed to proceed.
    const spent = await env.DB.prepare('UPDATE accounts SET free_exports_used = free_exports_used + 1 WHERE id = ? AND free_exports_used = ?')
      .bind(row.id, row.free_exports_used)
      .run();
    if (spent.meta.changes === 0) throw new ApiError('rateLimited');
  }

  await env.DB.prepare('INSERT INTO export_events (id, account_id, kind, created_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), row.id, access.state === 'free_active' ? 'free' : 'paid', iso())
    .run();

  return new Response(archive, {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': 'attachment; filename="hertls-figma-bundle.zip"'
    }
  });
}

/**
 * Asking for a reset link.
 *
 * The reply is the same whatever happened: account found or not, email on file or not, provider
 * up or down. Anything else turns this endpoint into a way of asking whether an account exists,
 * which is the question the sign-in form is already careful not to answer.
 */
async function requestReset(env: MailEnv, request: Request): Promise<Response> {
  const address = clientAddress(request);
  await guardRate(env, 'POST /auth/forgot', address);
  const body = forgotRequest.parse(await request.json());
  const row = await findByIdentifier(env, body.identifier);

  if (row?.email) {
    // Earlier links die when a new one is asked for, so a string of requests does not leave a
    // trail of live keys behind.
    await env.DB.prepare("UPDATE password_resets SET used_at = ? WHERE account_id = ? AND used_at IS NULL")
      .bind(iso(), row.id)
      .run();
    const token = randomToken();
    await env.DB.prepare(
      'INSERT INTO password_resets (id, account_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(crypto.randomUUID(), row.id, await hashToken(token), new Date(Date.now() + 3_600_000).toISOString(), iso())
      .run();
    const link = new URL(`/reset?token=${encodeURIComponent(token)}`, env.ASSET_ORIGIN ?? request.url).toString();
    await sendPasswordReset(env, row.email, link, body.language);
  }

  await recordFailure(env, 'POST /auth/forgot', address);
  return new Response(null, { status: 204 });
}

/** Spending a reset link. Single use, and it signs every device out — see the password change. */
async function completeReset(env: Env, request: Request): Promise<Response> {
  const body = resetRequest.parse(await request.json());
  const row = await env.DB.prepare(
    'SELECT id, account_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?'
  )
    .bind(await hashToken(body.token), iso())
    .first<{ id: string; account_id: string }>();
  if (!row) throw new ApiError('resetInvalid');

  await env.DB.batch([
    env.DB.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').bind(iso(), row.id),
    env.DB.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?').bind(await hashPassword(body.password), row.account_id),
    // Whoever was signed in before is not necessarily the person resetting the password. Every
    // session goes, including the attacker's if that is who was holding one.
    env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE account_id = ?').bind(iso(), row.account_id)
  ]);

  return new Response(null, { status: 204, headers: { 'set-cookie': clearedCookie() } });
}

async function route(request: Request, env: AdminEnv & MailEnv & PaymentEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  const address = clientAddress(request);

  if (method === 'GET' && path === '/api/auth/username-available') {
    await guardRate(env, 'GET /auth/username-available', address);
    const parsed = usernameSchema.safeParse(url.searchParams.get('username') ?? '');
    if (!parsed.success) return json({ available: false });
    const taken = await env.DB.prepare('SELECT 1 FROM accounts WHERE lower(username) = lower(?)').bind(parsed.data).first();
    return json({ available: taken === null });
  }

  if (method === 'GET' && path === '/api/payment-methods') return paymentMethods(request, env);

  if (method === 'POST' && path === '/api/auth/register') {
    const body = registerRequest.parse(await request.json());
    const id = await createAccount(env, body.username, body.password, body.email);
    const session = await openSession(env, request, id, true);
    const row = (await loadAccountRow(env, id))!;
    return json(await snapshotFor(env, row, session.id), { headers: { 'set-cookie': sessionCookie(session.token, session.maxAge) } });
  }

  if (method === 'POST' && path === '/api/auth/redeem-register') {
    const body = registerWithCodeRequest.parse(await request.json());
    // The account is created first so the redemption has an owner to record against, and the
    // card is only touched once the account exists — a failed redemption leaves a usable account
    // rather than a half-registered username the buyer collides with on their second try.
    const id = await createAccount(env, body.username, body.password, body.email);
    const row = (await loadAccountRow(env, id))!;
    const result = await redeemCode(env, request, row, body.code, 'POST /auth/redeem-register');
    const session = await openSession(env, request, id, true);
    return json(result, { headers: { 'set-cookie': sessionCookie(session.token, session.maxAge) } });
  }

  if (method === 'POST' && path === '/api/auth/login') {
    await guardRate(env, 'POST /auth/login', address);
    const body = loginRequest.parse(await request.json());
    const row = await findByIdentifier(env, body.identifier);
    // Verified even when no account matched, so the response time does not answer "does this
    // username exist" for anyone who is watching the clock.
    const ok = await verifyPassword(body.password, row?.password_hash ?? DUMMY_PASSWORD_HASH);
    if (!row || !ok) {
      await recordFailure(env, 'POST /auth/login', address);
      throw new ApiError('badCredentials');
    }
    await clearFailures(env, 'POST /auth/login', address);
    const session = await openSession(env, request, row.id, body.remember);
    return json(await snapshotFor(env, row, session.id), { headers: { 'set-cookie': sessionCookie(session.token, session.maxAge) } });
  }

  if (method === 'POST' && path === '/api/auth/forgot') return requestReset(env, request);
  if (method === 'POST' && path === '/api/auth/reset') return completeReset(env, request);

  if (method === 'POST' && path === '/api/auth/logout') {
    const token = readCookie(request, 'hertls_session');
    if (token) await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE refresh_token_hash = ?').bind(iso(), await hashToken(token)).run();
    return new Response(null, { status: 204, headers: { 'set-cookie': clearedCookie() } });
  }

  if (method === 'GET' && path === '/api/me') {
    const { row, sessionId } = await requireSession(env, request);
    return json(await snapshotFor(env, row, sessionId));
  }

  if (method === 'POST' && path === '/api/codes/redeem') {
    const { row, sessionId } = await requireSession(env, request);
    const body = redeemRequest.parse(await request.json());
    const result = await redeemCode(env, request, row, body.code, 'POST /codes/redeem');
    void sessionId;
    return json(result);
  }

  if (method === 'POST' && path === '/api/auth/password') {
    const { row, sessionId } = await requireSession(env, request);
    await guardRate(env, 'POST /auth/password', row.id);
    const body = changePasswordRequest.parse(await request.json());
    if (!(await verifyPassword(body.current, row.password_hash))) {
      await recordFailure(env, 'POST /auth/password', row.id);
      throw new ApiError('badCredentials');
    }
    await env.DB.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?').bind(await hashPassword(body.next), row.id).run();
    // Every other device goes. A password change is usually a response to believing someone else
    // has the old one, and leaving their session alive would answer nothing.
    await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE account_id = ? AND id != ?').bind(iso(), row.id, sessionId).run();
    await clearFailures(env, 'POST /auth/password', row.id);
    return json(await snapshotFor(env, (await loadAccountRow(env, row.id))!, sessionId));
  }

  if (method === 'POST' && path === '/api/auth/email') {
    const { row, sessionId } = await requireSession(env, request);
    await guardRate(env, 'POST /auth/email', row.id);
    const body = changeEmailRequest.parse(await request.json());
    if (!(await verifyPassword(body.password, row.password_hash))) {
      await recordFailure(env, 'POST /auth/email', row.id);
      throw new ApiError('badCredentials');
    }
    try {
      await env.DB.prepare('UPDATE accounts SET email = ? WHERE id = ?').bind(body.email, row.id).run();
    } catch {
      throw new ApiError('emailTaken');
    }
    await clearFailures(env, 'POST /auth/email', row.id);
    return json(await snapshotFor(env, (await loadAccountRow(env, row.id))!, sessionId));
  }

  if (method === 'DELETE' && path === '/api/me') {
    const { row } = await requireSession(env, request);
    // Anonymised, not erased: the redemptions and the export ledger stay, or deleting an account
    // would launder a spent card back into sellable stock and the counts would stop reconciling.
    await env.DB.prepare('UPDATE accounts SET username = ?, email = NULL, password_hash = ?, status = ? WHERE id = ?')
      .bind(`deleted_${row.id.slice(-8)}`, await hashPassword(randomToken()), 'deleted', row.id)
      .run();
    await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE account_id = ?').bind(iso(), row.id).run();
    return new Response(null, { status: 204, headers: { 'set-cookie': clearedCookie() } });
  }

  if (method === 'DELETE' && path.startsWith('/api/me/sessions/')) {
    const { row, sessionId } = await requireSession(env, request);
    await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND account_id = ?')
      .bind(iso(), path.slice('/api/me/sessions/'.length), row.id)
      .run();
    return json(await snapshotFor(env, row, sessionId));
  }

  if (method === 'DELETE' && path === '/api/me/sessions') {
    const { row, sessionId } = await requireSession(env, request);
    await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE account_id = ? AND id != ?').bind(iso(), row.id, sessionId).run();
    return json(await snapshotFor(env, row, sessionId));
  }

  if (method === 'POST' && path === '/api/export/bundle') return exportBundle(env, request);

  if (method === 'POST' && path === '/api/payments') {
    const { row } = await requireSession(env, request);
    return createPayment(request, env, row.id);
  }

  // The operator's surface. Bearer token, and absent entirely when no token is configured.
  if (method === 'GET' && path === '/api/admin/payment-channels') return adminPaymentChannels(request, env);
  if (method === 'PATCH' && /^\/api\/admin\/payment-channels\/[^/]+$/.test(path)) {
    return updatePaymentChannel(request, env, decodeURIComponent(path.split('/')[4]));
  }
  if (method === 'POST' && path === '/api/admin/batches') return mint(request, env);
  if (method === 'GET' && path === '/api/admin/batches') return batches(request, env);
  if (method === 'GET' && path.startsWith('/api/admin/codes/')) return lookup(request, env, path.slice('/api/admin/codes/'.length));
  if (method === 'DELETE' && /^\/api\/admin\/codes\/[^/]+$/.test(path)) {
    return deleteUnused(request, env, path.slice('/api/admin/codes/'.length));
  }
  if (method === 'POST' && /^\/api\/admin\/codes\/[^/]+\/revoke$/.test(path)) {
    return revoke(request, env, path.split('/')[4]);
  }
  if (method === 'POST' && /^\/api\/admin\/accounts\/[^/]+\/role$/.test(path)) {
    return setRole(request, env, decodeURIComponent(path.split('/')[4]));
  }

  /**
   * Everything that is not an API call is the site.
   *
   * The Worker claims every request and delegates here, rather than letting the asset layer sort
   * it out first: `run_worker_first` with a path list was silently not applied on the deployed
   * config, and `/api/me` came back as index.html — a 200 carrying the wrong thing, which is the
   * failure mode hardest to notice. Routing that the code performs is routing that can be read.
   */
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request: Request, env: AdminEnv & MailEnv & PaymentEnv): Promise<Response> {
    try {
      return await route(request, env);
    } catch (error) {
      if (error instanceof ApiError) return failure(error);
      // A rejected schema is a malformed client, not a server fault, and the detail stays here:
      // echoing a validation trace back tells a prober exactly what shape to send next.
      if (error instanceof Error && error.name === 'ZodError') return json({ error: 'weakPassword' }, { status: 422 });
      console.error(error);
      return json({ error: 'badCredentials' }, { status: 500 });
    }
  }
};
