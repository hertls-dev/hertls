import { RATE_LIMITS } from '../../src/lib/auth/contract';
import type { Account, AuthSnapshot, DeviceSession, Plan, Redemption } from '../../src/lib/auth/types';
import { ApiError } from './http';

export interface Env {
  DB: D1Database;
  /** Held as a Worker secret, never in the database: see `codes.code_hash`. */
  CODE_PEPPER: string;
  /**
   * Where the icon artwork is served from. Unset means this Worker's own origin, which is right
   * in production because the app and the API are deployed together. In development they are two
   * ports — Vite serves the artwork — so it has to be said out loud.
   */
  ASSET_ORIGIN?: string;
  /** The built site. The Worker runs first and hands everything that is not an API call to it. */
  ASSETS: Fetcher;
}

interface AccountRow {
  id: string;
  username: string;
  email: string | null;
  password_hash: string;
  free_exports_used: number;
  entitlement_until: string | null;
  is_lifetime: number;
  current_plan: 'month' | 'year' | 'lifetime' | null;
  role: 'user' | 'admin';
  status: string;
  created_at: string;
}

export function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    freeExportsUsed: row.free_exports_used,
    entitlementUntil: row.entitlement_until,
    // SQLite has no boolean; every read has to put it back or the client sees `1` where it
    // expects `true` and the contract's schema rejects the response.
    isLifetime: row.is_lifetime === 1,
    plan: row.current_plan,
    role: row.role,
    createdAt: row.created_at
  };
}

export async function loadAccountRow(env: Env, id: string): Promise<AccountRow | null> {
  return env.DB.prepare('SELECT * FROM accounts WHERE id = ? AND status = ?').bind(id, 'active').first<AccountRow>();
}

export async function findByIdentifier(env: Env, identifier: string): Promise<AccountRow | null> {
  return env.DB.prepare(
    'SELECT * FROM accounts WHERE (lower(username) = lower(?1) OR lower(email) = lower(?1)) AND status = ?2'
  )
    .bind(identifier, 'active')
    .first<AccountRow>();
}

export async function snapshotFor(env: Env, row: AccountRow, currentSessionId: string | null): Promise<AuthSnapshot> {
  const sessions = await env.DB.prepare(
    'SELECT id, device_label, user_agent, last_seen_at FROM sessions WHERE account_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_seen_at DESC'
  )
    .bind(row.id, new Date().toISOString())
    .all<{ id: string; device_label: string | null; user_agent: string | null; last_seen_at: string }>();

  const redemptions = await env.DB.prepare(
    "SELECT id, plan, added_days, masked_code, redeemed_at FROM redemptions WHERE account_id = ? AND result = 'ok' ORDER BY redeemed_at DESC LIMIT 50"
  )
    .bind(row.id)
    .all<{ id: string; plan: Plan; added_days: number | null; masked_code: string; redeemed_at: string }>();

  return {
    account: toAccount(row),
    sessions: sessions.results.map<DeviceSession>((session) => ({
      id: session.id,
      label: session.device_label ?? 'Browser',
      agent: session.user_agent ?? 'Browser',
      lastSeenAt: session.last_seen_at,
      current: session.id === currentSessionId
    })),
    redemptions: redemptions.results.map<Redemption>((entry) => ({
      id: entry.id,
      plan: entry.plan,
      addedDays: entry.added_days,
      redeemedAt: entry.redeemed_at,
      maskedCode: entry.masked_code
    }))
  };
}

const WINDOW_MS = 3_600_000;

/**
 * Counts only failures, inside a rolling hour, per address and endpoint. A successful call clears
 * the subject's history: someone who mistypes a password four times and then gets it right is not
 * one attempt away from being locked out tomorrow.
 */
export async function guardRate(env: Env, scope: keyof typeof RATE_LIMITS, subject: string): Promise<void> {
  const cutoff = new Date(Date.now() - WINDOW_MS).toISOString();
  const row = await env.DB.prepare(
    'SELECT count(*) AS hits, min(created_at) AS oldest FROM rate_attempts WHERE scope = ? AND subject = ? AND created_at > ?'
  )
    .bind(scope, subject, cutoff)
    .first<{ hits: number; oldest: string | null }>();

  if (!row || row.hits < RATE_LIMITS[scope]) return;
  const retryAfter = Math.max(1, Math.ceil((new Date(row.oldest!).getTime() + WINDOW_MS - Date.now()) / 1000));
  throw new ApiError('rateLimited', retryAfter);
}

export async function recordFailure(env: Env, scope: string, subject: string): Promise<void> {
  await env.DB.prepare('INSERT INTO rate_attempts (id, scope, subject, created_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), scope, subject, new Date().toISOString())
    .run();
}

export async function clearFailures(env: Env, scope: string, subject: string): Promise<void> {
  await env.DB.prepare('DELETE FROM rate_attempts WHERE scope = ? AND subject = ?').bind(scope, subject).run();
}
