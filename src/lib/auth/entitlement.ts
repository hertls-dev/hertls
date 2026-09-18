import { FREE_EXPORT_QUOTA, PLAN_DAYS, type Account, type Plan } from './types';

/** Ranked, so topping an annual card up with a monthly one does not demote the customer. */
const PLAN_RANK: Record<Plan, number> = { month: 1, year: 2, lifetime: 3 };

/**
 * What the account may do, as one value. The UI asks this rather than re-deriving "is it paid,
 * and is it expired, and are there free exports left" at each call site — three places answering
 * that question separately is how a paywall ends up open on one screen and shut on another.
 */
export type AccessState = 'free_active' | 'paid_active' | 'paid_lifetime' | 'read_only';

/**
 * Both reasons produce the same permissions and need opposite words: one person has finished a
 * trial and has never paid, the other has paid and lapsed. Collapsing them into a single
 * "upgrade" message wastes the only moment either of them is listening.
 */
export type ReadOnlyReason = 'freeExhausted' | 'expired';

export interface Access {
  state: AccessState;
  /** The card behind `paid_active`/`paid_lifetime`, so the UI can name it rather than guess. */
  plan: Plan | null;
  reason: ReadOnlyReason | null;
  canExport: boolean;
  /** Free exports left, or null once the account is paid and the count stops mattering. */
  freeExportsLeft: number | null;
  /** Whole days until the entitlement lapses, or null when nothing is counting down. */
  daysLeft: number | null;
  expiresAt: string | null;
}

/** The point at which the account page turns the entitlement card into a warning. */
export const EXPIRY_WARNING_DAYS = 7;

const DAY_MS = 86_400_000;

export function deriveAccess(account: Account, now: Date = new Date()): Access {
  if (account.isLifetime) {
    return { state: 'paid_lifetime', plan: 'lifetime', reason: null, canExport: true, freeExportsLeft: null, daysLeft: null, expiresAt: null };
  }

  const until = account.entitlementUntil ? new Date(account.entitlementUntil) : null;
  if (until && until.getTime() > now.getTime()) {
    return {
      state: 'paid_active',
      plan: account.plan,
      reason: null,
      canExport: true,
      freeExportsLeft: null,
      // Rounded up: an entitlement with six hours left has one day left, not zero.
      daysLeft: Math.ceil((until.getTime() - now.getTime()) / DAY_MS),
      expiresAt: account.entitlementUntil
    };
  }

  const freeExportsLeft = Math.max(0, FREE_EXPORT_QUOTA - account.freeExportsUsed);
  if (freeExportsLeft > 0) {
    return { state: 'free_active', plan: null, reason: null, canExport: true, freeExportsLeft, daysLeft: null, expiresAt: null };
  }

  return {
    state: 'read_only',
    // Kept through a lapse, so the renewal message can say what they used to hold.
    plan: account.plan,
    // Having once held an entitlement is what separates a lapsed customer from a spent trial.
    reason: until ? 'expired' : 'freeExhausted',
    canExport: false,
    freeExportsLeft: 0,
    daysLeft: null,
    expiresAt: account.entitlementUntil
  };
}

export function isExpiringSoon(access: Access): boolean {
  return access.state === 'paid_active' && access.daysLeft !== null && access.daysLeft <= EXPIRY_WARNING_DAYS;
}

/**
 * Applying a card. Dated cards add to whatever is left rather than replacing it, so redeeming
 * early never costs the buyer the days they already hold. A lifetime card ends the clock and
 * keeps no remainder — there is nothing left for the days to be worth.
 *
 * Redeeming a dated card onto a lifetime account is refused by the server before this runs, and
 * the code is not consumed; that refusal is a product decision, not an arithmetic one.
 */
export function applyPlan(account: Account, plan: Plan, now: Date = new Date()): Account {
  if (plan === 'lifetime') {
    return { ...account, isLifetime: true, entitlementUntil: null, plan: 'lifetime' };
  }

  const days = PLAN_DAYS[plan]!;
  const current = account.entitlementUntil ? new Date(account.entitlementUntil) : null;
  const live = current !== null && current.getTime() > now.getTime();
  const base = live ? current : now;

  /**
   * The tier only ever climbs while the entitlement is unbroken, and starts fresh once it has
   * lapsed. An annual customer who adds a month is still an annual customer; someone who let a
   * year run out and came back with a monthly card is not.
   */
  const held = live ? account.plan : null;
  const ranked = held && PLAN_RANK[held] > PLAN_RANK[plan] ? held : plan;

  return { ...account, entitlementUntil: new Date(base.getTime() + days * DAY_MS).toISOString(), plan: ranked };
}
