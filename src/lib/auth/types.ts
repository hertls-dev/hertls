/**
 * The shapes the account server speaks. They are kept apart from the client that fetches them so
 * the entitlement rules can be tested without a transport, and so swapping the stand-in client
 * for the real one is a change to one file rather than to every page.
 */

/**
 * `admin` is the operator: it opens the card-minting surface and nothing else. It is not a bigger
 * entitlement — an admin who should never hit the paywall is given a lifetime card like anyone
 * else, so that one rule keeps deciding who may export.
 */
export type Role = 'user' | 'admin';

/** What a card is worth. `lifetime` never expires; the other two add days to a running total. */
export type Plan = 'month' | 'year' | 'lifetime';

export const PLAN_DAYS: Record<Plan, number | null> = {
  month: 30,
  year: 365,
  lifetime: null
};

/**
 * Three exports, once, for the life of the account — not three a month. An account that has
 * paid and then lapsed does not get them back, which is the whole reason the counter lives on
 * the server next to the export it guards rather than in this browser.
 */
export const FREE_EXPORT_QUOTA = 3;

export interface Account {
  id: string;
  username: string;
  /** Optional at sign-up, and the only way a password can ever be recovered. */
  email: string | null;
  freeExportsUsed: number;
  /** ISO timestamp, or null for an account that has never redeemed a dated card. */
  entitlementUntil: string | null;
  isLifetime: boolean;
  /**
   * Which kind of card the account currently holds, or null for one that has never redeemed a
   * dated card. Kept because "valid until March" cannot answer "am I a monthly or an annual
   * customer" — the days add up either way, and the two are different people to talk to.
   */
  plan: Plan | null;
  role: Role;
  createdAt: string;
}

export interface DeviceSession {
  id: string;
  label: string;
  agent: string;
  lastSeenAt: string;
  current: boolean;
}

export interface Redemption {
  id: string;
  plan: Plan;
  /** Null for a lifetime card, which adds no days because it ends the clock. */
  addedDays: number | null;
  redeemedAt: string;
  /** Only the last group survives the server, so this is all support can ever quote back. */
  maskedCode: string;
}

/**
 * The codes the redeem endpoint can answer with. They are deliberately coarser than the server's
 * own reasons: `notFound` covers a code that was never issued *and* one that was revoked, so the
 * page cannot be used to tell those apart.
 */
export type RedeemFailure =
  | 'notFound'
  | 'alreadyRedeemed'
  | 'windowExpired'
  | 'alreadyLifetime'
  | 'rateLimited';

export type AuthFailure =
  | 'badCredentials'
  | 'usernameTaken'
  /** Email doubles as a sign-in identifier, so two accounts cannot share one. */
  | 'emailTaken'
  | 'weakPassword'
  /** The posted token library is not one. */
  | 'malformedLibrary'
  | 'paymentMethodDisabled'
  | 'paymentProviderNotConfigured'
  | 'paymentPriceInvalid'
  /**
   * The reset link is spent, expired or unknown — deliberately one code for all three, so the
   * endpoint cannot be used to tell a real token from a fabricated one.
   *
   * The *message* is not neutral, though, and should not be: by far the most common way to see
   * this is a person clicking their own link twice, having already succeeded. Wording it as
   * "ask for a new one" sends them to redo something that is already done. The copy names that
   * case first and still says nothing the server did not already say.
   */
  | 'resetInvalid'
  | 'rateLimited';

export class AuthError extends Error {
  constructor(
    readonly code: RedeemFailure | AuthFailure,
    /** Seconds until a rate-limited caller may try again; the page shows a real number, not "later". */
    readonly retryAfter?: number
  ) {
    super(code);
    this.name = 'AuthError';
  }
}

export interface AuthSnapshot {
  account: Account;
  sessions: DeviceSession[];
  redemptions: Redemption[];
}

export interface RedeemResult {
  account: Account;
  plan: Plan;
  /** Null when the card was a lifetime one. */
  grantedUntil: string | null;
}
