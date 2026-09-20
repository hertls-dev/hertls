import { authSnapshotSchema, errorSchema, redeemResultSchema } from './contract';
import { AuthError, type AuthSnapshot, type RedeemResult } from './types';
import type { AuthClient } from './client';
import type { TokenLibrary } from '../../domain/types';

/**
 * The real transport. It is the same interface the stand-in implements, so the pages never learn
 * which one they are talking to.
 *
 * Responses are parsed through the contract rather than trusted. A server that changes shape is a
 * bug worth finding at the boundary, not three components later where it surfaces as a blank
 * field — and the same schemas are what the server validates its own output against.
 */
const BASE = '/api';

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    // The session is an HttpOnly cookie, so it travels only if it is asked for. Nothing in this
    // file ever sees the token, which is the point: a script on the page cannot steal it either.
    credentials: 'same-origin',
    headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers
  });

  if (response.ok) {
    // Logout and account deletion intentionally return 204 with no body. Treat that as a
    // complete response before validating the content type used by JSON and ZIP endpoints.
    if (response.status === 204) return response;
    /**
     * A 200 is not proof the API answered. With no dev proxy in front of it, Vite serves the
     * SPA's own index.html for `/api/...` at status 200, and parsing that as a snapshot fails far
     * from the cause. Naming it here turns a mysterious "could not reach the server" into the one
     * sentence that says what to fix.
     */
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('json') && !type.includes('zip')) {
      throw new Error(`Expected the API at ${BASE}${path}, got ${type || 'no content type'}. Is the API proxied to the account server?`);
    }
    return response;
  }

  const body = await response.json().catch(() => null);
  const parsed = errorSchema.safeParse(body);
  if (parsed.success) throw new AuthError(parsed.data.error, parsed.data.retryAfter);
  // An unparseable failure is a server or a network the client cannot reason about; it must not
  // be reported as a credential problem.
  throw new Error(`Request failed: ${response.status}`);
}

async function snapshot(path: string, init?: RequestInit): Promise<AuthSnapshot> {
  return authSnapshotSchema.parse(await (await call(path, init)).json());
}

async function redeemed(path: string, init: RequestInit): Promise<RedeemResult> {
  return redeemResultSchema.parse(await (await call(path, init)).json());
}

const body = (value: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(value) });

export const httpAuthClient: AuthClient = {
  async current() {
    try {
      return await snapshot('/me');
    } catch (error) {
      // No session is the ordinary state of a first visit, not a failure to report.
      if (error instanceof AuthError && error.code === 'badCredentials') return null;
      throw error;
    }
  },

  async usernameAvailable(username) {
    const response = await call(`/auth/username-available?username=${encodeURIComponent(username)}`);
    const { available } = (await response.json()) as { available: boolean };
    return available;
  },

  register: (input) => snapshot('/auth/register', body(input)),
  registerWithCode: (input) => redeemed('/auth/redeem-register', body(input)),
  login: (input) => snapshot('/auth/login', body(input)),
  redeem: (code) => redeemed('/codes/redeem', body({ code })),
  changePassword: (input) => snapshot('/auth/password', body(input)),
  changeEmail: (input) => snapshot('/auth/email', body(input)),
  revokeSession: (sessionId) => snapshot(`/me/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
  revokeOtherSessions: () => snapshot('/me/sessions', { method: 'DELETE' }),

  async logout() {
    await call('/auth/logout', { method: 'POST' });
  },

  async requestPasswordReset(input) {
    await call('/auth/forgot', body(input));
  },

  async completePasswordReset(input) {
    await call('/auth/reset', body(input));
  },

  async deleteAccount() {
    await call('/me', { method: 'DELETE' });
  },

  /**
   * The bundle is built by the server and arrives as bytes. Nothing is validated here because
   * there is nothing to validate: a zip either opens or it does not, and the parts that decide
   * whether it was owed — the entitlement, the counter, the ledger — were settled before the
   * first byte was written.
   */
  async exportBundle(library: TokenLibrary) {
    const response = await call('/export/bundle', body({ library }));
    return response.blob();
  }
};
