import { describe, expect, it } from 'vitest';
import { applyPlan, deriveAccess, isExpiringSoon } from './entitlement';
import { FREE_EXPORT_QUOTA, type Account } from './types';

const NOW = new Date('2026-09-18T00:00:00.000Z');

function account(overrides: Partial<Account> = {}): Account {
  return {
    id: 'acc_1',
    username: 'designer',
    email: null,
    freeExportsUsed: 0,
    entitlementUntil: null,
    isLifetime: false,
    plan: null,
    role: 'user',
    createdAt: NOW.toISOString(),
    ...overrides
  };
}

function inDays(days: number): string {
  return new Date(NOW.getTime() + days * 86_400_000).toISOString();
}

describe('deriveAccess', () => {
  it('lets a new account export on its free quota', () => {
    const access = deriveAccess(account(), NOW);
    expect(access.state).toBe('free_active');
    expect(access.canExport).toBe(true);
    expect(access.freeExportsLeft).toBe(FREE_EXPORT_QUOTA);
  });

  it('closes the gate once the quota is spent', () => {
    const access = deriveAccess(account({ freeExportsUsed: FREE_EXPORT_QUOTA }), NOW);
    expect(access.state).toBe('read_only');
    expect(access.reason).toBe('freeExhausted');
    expect(access.canExport).toBe(false);
  });

  it('does not hand the free quota back when a paid account lapses', () => {
    const lapsed = account({ freeExportsUsed: FREE_EXPORT_QUOTA, entitlementUntil: inDays(-1) });
    const access = deriveAccess(lapsed, NOW);
    expect(access.canExport).toBe(false);
    expect(access.reason).toBe('expired');
  });

  it('tells a spent trial apart from a lapsed subscription, because the words differ', () => {
    expect(deriveAccess(account({ freeExportsUsed: 3 }), NOW).reason).toBe('freeExhausted');
    expect(deriveAccess(account({ freeExportsUsed: 3, entitlementUntil: inDays(-30) }), NOW).reason).toBe('expired');
  });

  it('counts a part day as a day left, so nobody is told zero while they can still export', () => {
    const access = deriveAccess(account({ entitlementUntil: inDays(0.25) }), NOW);
    expect(access.state).toBe('paid_active');
    expect(access.daysLeft).toBe(1);
  });

  it('never counts down or offers anything to a lifetime account', () => {
    const access = deriveAccess(account({ isLifetime: true, freeExportsUsed: FREE_EXPORT_QUOTA }), NOW);
    expect(access.state).toBe('paid_lifetime');
    expect(access.canExport).toBe(true);
    expect(access.expiresAt).toBeNull();
  });

  it('warns only inside the last week, and never on a lifetime account', () => {
    expect(isExpiringSoon(deriveAccess(account({ entitlementUntil: inDays(7) }), NOW))).toBe(true);
    expect(isExpiringSoon(deriveAccess(account({ entitlementUntil: inDays(30) }), NOW))).toBe(false);
    expect(isExpiringSoon(deriveAccess(account({ isLifetime: true }), NOW))).toBe(false);
  });
});

describe('which card the account is said to hold', () => {
  it('names the tier a first card sets', () => {
    expect(applyPlan(account(), 'month', NOW).plan).toBe('month');
  });

  it('keeps an annual customer annual when they top up with a month', () => {
    const annual = account({ plan: 'year', entitlementUntil: inDays(100) });
    expect(applyPlan(annual, 'month', NOW).plan).toBe('year');
  });

  it('upgrades when the bigger card is the new one', () => {
    const monthly = account({ plan: 'month', entitlementUntil: inDays(10) });
    expect(applyPlan(monthly, 'year', NOW).plan).toBe('year');
  });

  it('starts the tier over once the entitlement has lapsed', () => {
    // Someone who let a year run out and came back with a monthly card is a monthly customer.
    const lapsed = account({ plan: 'year', entitlementUntil: inDays(-30) });
    expect(applyPlan(lapsed, 'month', NOW).plan).toBe('month');
  });

  it('reads lifetime off the account even though nothing is counting down', () => {
    expect(deriveAccess(account({ isLifetime: true, plan: 'lifetime' }), NOW).plan).toBe('lifetime');
  });

  it('remembers the lapsed tier, so a renewal can say what they used to have', () => {
    const lapsed = account({ plan: 'year', entitlementUntil: inDays(-1), freeExportsUsed: 3 });
    expect(deriveAccess(lapsed, NOW).plan).toBe('year');
  });
});

describe('applyPlan', () => {
  it('starts the clock from now for an account that has never paid', () => {
    expect(applyPlan(account(), 'month', NOW).entitlementUntil).toBe(inDays(30));
  });

  it('adds to the days still held rather than replacing them', () => {
    const renewing = account({ entitlementUntil: inDays(100) });
    expect(applyPlan(renewing, 'year', NOW).entitlementUntil).toBe(inDays(465));
  });

  it('starts from now, not from the past, when the entitlement has already lapsed', () => {
    const lapsed = account({ entitlementUntil: inDays(-90) });
    expect(applyPlan(lapsed, 'month', NOW).entitlementUntil).toBe(inDays(30));
  });

  it('ends the clock on a lifetime card and keeps no remainder', () => {
    const upgraded = applyPlan(account({ entitlementUntil: inDays(200) }), 'lifetime', NOW);
    expect(upgraded.isLifetime).toBe(true);
    expect(upgraded.entitlementUntil).toBeNull();
  });
});
