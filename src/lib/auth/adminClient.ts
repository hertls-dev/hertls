import { errorSchema } from './contract';
import { AuthError } from './types';
import type { MintedCard } from './cards';
import type { Plan } from './types';

/**
 * The operator's calls. They are kept apart from `AuthClient` because they are not part of being
 * signed in: every account uses that interface, and three people will ever use this one.
 *
 * There is no stand-in. The mock account server exists so the sign-up and activation flows can be
 * walked with nothing running; minting cards against a fake database would produce codes that
 * cannot be redeemed, which is worse than an honest failure.
 */
export interface MintInput {
  plan: Plan;
  quantity: number;
  origin: string;
  channel?: string;
  note?: string;
  redeemableUntil?: string;
}

export interface CardStatus {
  plan: Plan;
  status: string;
  used_count: number;
  max_activations: number;
  redeemable_until: string | null;
  created_at: string;
  channel: string | null;
  note: string | null;
  account_id: string | null;
  redeemed_at: string | null;
  granted_until: string | null;
  code: string;
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(`/api/admin${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers
  });
  if (response.ok) return response;

  const parsed = errorSchema.safeParse(await response.json().catch(() => null));
  if (parsed.success) throw new AuthError(parsed.data.error, parsed.data.retryAfter);
  throw new Error(`Request failed: ${response.status}`);
}

/** Columns are quoted throughout by the server, so unquoting is the whole parse. */
function parseCsv(text: string): MintedCard[] {
  const [, ...rows] = text.trim().split('\r\n');
  return rows.map((row) => {
    const [, , code, display, url] = row.split('","').map((cell) => cell.replace(/^"|"$/g, '').replace(/""/g, '"'));
    return { code, display, url };
  });
}

export interface BatchSummary {
  id: string;
  plan: Plan;
  quantity: number;
  channel: string | null;
  note: string | null;
  created_at: string;
  minted: number;
  redeemed: number;
  revoked: number;
}

export type RoleInput = 'user' | 'admin';

export const adminClient = {
  async batches(): Promise<BatchSummary[]> {
    const { batches } = (await (await call('/batches')).json()) as { batches: BatchSummary[] };
    return batches;
  },

  /**
   * Returns the CSV twice over: as text to hand the browser, and parsed, because a batch of one —
   * a card for yourself — is read off the screen rather than opened in a spreadsheet.
   */
  async mint(input: MintInput): Promise<{ csv: string; cards: MintedCard[]; batchId: string }> {
    const csv = await (await call('/batches', { method: 'POST', body: JSON.stringify(input) })).text();
    const batchId = csv.split('\r\n')[1]?.split('","')[0].replace(/^"/, '') ?? '';
    return { csv, cards: parseCsv(csv), batchId };
  },

  async lookup(code: string): Promise<CardStatus> {
    return (await call(`/codes/${encodeURIComponent(code)}`)).json();
  },

  async revoke(code: string): Promise<void> {
    await call(`/codes/${encodeURIComponent(code)}/revoke`, { method: 'POST' });
  },

  async deleteUnused(code: string): Promise<void> {
    await call(`/codes/${encodeURIComponent(code)}`, { method: 'DELETE' });
  },

  async setRole(username: string, role: RoleInput, token: string): Promise<{ username: string; role: RoleInput }> {
    return (
      await call(`/accounts/${encodeURIComponent(username)}/role`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify({ role })
      })
    ).json();
  }
};
