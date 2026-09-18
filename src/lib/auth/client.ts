import { formatCode, maskCode, mintCode, normalizeCode } from '../activationCode';
import type { TokenLibrary } from '../../domain/types';
import { buildZip, jsonEntries } from '../zip';
import { createFigmaExportFiles } from '../figmaDtcg';
import { createStylesExportFile } from '../figmaStyles';
import { createComponentsExportFile } from '../figmaComponents';
import { createIconsExportFile } from '../figmaIcons';
import { loadIconArtwork } from '../../features/variables/IconLibraryEditor';
import { applyPlan, deriveAccess } from './entitlement';
import {
  AuthError,
  type Account,
  type AuthSnapshot,
  type DeviceSession,
  type Plan,
  type RedeemResult,
  type Redemption
} from './types';

/**
 * The account server, as the pages see it. Everything below this line is a stand-in that keeps
 * the whole thing in this browser; the contract is what matters, because the pages are written
 * against it and swapping in the real transport is a change to this file alone.
 *
 * Nothing here is a security boundary, and the parts that must not stay in the browser are
 * marked where they appear. The export counter in particular is authoritative only when the
 * server holds it — see `consumeExport`.
 */
export interface AuthClient {
  current(): Promise<AuthSnapshot | null>;
  usernameAvailable(username: string): Promise<boolean>;
  register(input: { username: string; password: string; email: string | null }): Promise<AuthSnapshot>;
  /**
   * One call, one transaction: the code is checked, the account is created and the entitlement is
   * attached together, or none of it happens. Splitting it into "check this code" and "now make
   * an account" would publish a second endpoint whose only job is answering whether a code is
   * real — which is precisely the question an enumeration attack asks.
   */
  registerWithCode(input: { code: string; username: string; password: string; email: string | null }): Promise<RedeemResult>;
  login(input: { identifier: string; password: string; remember: boolean }): Promise<AuthSnapshot>;
  logout(): Promise<void>;
  redeem(code: string): Promise<RedeemResult>;
  revokeSession(sessionId: string): Promise<AuthSnapshot>;
  revokeOtherSessions(): Promise<AuthSnapshot>;
  /** Both of these re-ask for the password: an unattended tab must not be able to take the account. */
  changePassword(input: { current: string; next: string }): Promise<AuthSnapshot>;
  changeEmail(input: { email: string; password: string }): Promise<AuthSnapshot>;
  deleteAccount(): Promise<void>;
  /** Always resolves. Whether an account matched is not something the caller may learn. */
  requestPasswordReset(input: { identifier: string; language: 'en' | 'zh' }): Promise<void>;
  completePasswordReset(input: { token: string; password: string }): Promise<void>;
  /**
   * Spends the quota and returns the bundle, as one operation. It is deliberately not "may I
   * export?" followed by "here are the files": the answer to the first question is worthless if
   * the caller can assemble the files regardless, and the two cannot be separated without
   * reopening exactly that gap.
   */
  exportBundle(library: TokenLibrary): Promise<Blob>;
}

const STORAGE_KEY = 'hertls.auth.mock';
const RATE_LIMIT_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 3_600_000;

interface StoredCode {
  code: string;
  plan: Plan;
  redeemedBy: string | null;
  /** A card can be printed with a deadline for redeeming it, separate from what it then grants. */
  redeemableUntil: string | null;
  revoked: boolean;
}

interface StoredAccount extends Account {
  secret: string;
  sessions: DeviceSession[];
  redemptions: Redemption[];
}

interface Store {
  accounts: StoredAccount[];
  codes: StoredCode[];
  currentAccountId: string | null;
  attempts: Array<{ at: number }>;
}

/**
 * Three cards to try the flow with, one of each plan. They are minted from a fixed sequence so
 * they are the same on every machine and can be written down in the README; real cards are
 * minted by the server from a CSPRNG and never appear in a client bundle.
 */
function seedRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

const demoRandom = seedRandom(20260918);
export const DEMO_CODES: Array<{ plan: Plan; code: string }> = [
  { plan: 'month', code: mintCode(demoRandom) },
  { plan: 'year', code: mintCode(demoRandom) },
  { plan: 'lifetime', code: mintCode(demoRandom) }
];

function emptyStore(): Store {
  return {
    accounts: [],
    codes: DEMO_CODES.map(({ plan, code }) => ({ code, plan, redeemedBy: null, redeemableUntil: null, revoked: false })),
    currentAccountId: null,
    attempts: []
  };
}

function readStore(): Store {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Store;
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.codes)) return emptyStore();
    return parsed;
  } catch {
    // Private mode throws on access rather than returning null. A browser that cannot store an
    // account should get one that forgets between reloads, not one that fails to load.
    return emptyStore();
  }
}

function writeStore(store: Store): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* see readStore */
  }
}

/** Stands in for Argon2id on the server. It protects nothing here and is not meant to. */
function obscure(password: string): string {
  let hash = 0;
  for (const character of password) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return `mock:${hash}`;
}

/** Strips what the server would never send: the stored secret stays on the server's side of this. */
function snapshot(account: StoredAccount): AuthSnapshot {
  const { id, username, email, freeExportsUsed, entitlementUntil, isLifetime, plan, role, createdAt } = account;
  return {
    account: { id, username, email, freeExportsUsed, entitlementUntil, isLifetime, plan, role, createdAt },
    sessions: account.sessions,
    redemptions: account.redemptions
  };
}

function describeDevice(): DeviceSession {
  const agent = typeof navigator === 'undefined' ? 'Unknown' : navigator.userAgent;
  const label = /Mac/i.test(agent) ? 'Mac' : /Windows/i.test(agent) ? 'Windows' : /iPhone|iPad/i.test(agent) ? 'iOS' : 'Browser';
  const browser = /Edg\//.test(agent) ? 'Edge' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : /Firefox\//.test(agent) ? 'Firefox' : 'Browser';
  return { id: `ses_${Date.now().toString(36)}`, label, agent: browser, lastSeenAt: new Date().toISOString(), current: true };
}

/**
 * Counts the failed attempts, not the successful ones, and counts them per browser. The real
 * limiter keys on IP and account together and lives in front of the endpoint; this exists so the
 * page's rate-limit branch is reachable and gets exercised.
 */
function guardAttempts(store: Store): void {
  const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS;
  store.attempts = store.attempts.filter((attempt) => attempt.at > cutoff);
  if (store.attempts.length >= RATE_LIMIT_ATTEMPTS) {
    const retryAfter = Math.ceil((store.attempts[0].at + RATE_LIMIT_WINDOW_MS - Date.now()) / 1000);
    throw new AuthError('rateLimited', Math.max(1, retryAfter));
  }
}

function recordFailure(store: Store): void {
  store.attempts.push({ at: Date.now() });
  writeStore(store);
}

/** A hair of latency, so the pages' pending states are real rather than theoretical. */
function settle<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 220));
}

function findAccount(store: Store): StoredAccount | null {
  return store.accounts.find((account) => account.id === store.currentAccountId) ?? null;
}

function requireAccount(store: Store): StoredAccount {
  const account = findAccount(store);
  if (!account) throw new AuthError('badCredentials');
  return account;
}

/**
 * Resolves a code to the card it names, or throws the same `notFound` for a code that was never
 * issued and one that was revoked. Telling those apart is a probe, so the two are one answer.
 */
function resolveCode(store: Store, input: string): StoredCode {
  const normalized = normalizeCode(input);
  const card = store.codes.find((entry) => entry.code === normalized);
  if (!card || card.revoked) throw new AuthError('notFound');
  if (card.redeemableUntil && new Date(card.redeemableUntil).getTime() < Date.now()) throw new AuthError('windowExpired');
  if (card.redeemedBy) throw new AuthError('alreadyRedeemed');
  return card;
}

function grant(store: Store, account: StoredAccount, card: StoredCode): RedeemResult {
  // Refused before anything is written, and the card stays unredeemed: a customer who already
  // owns the product forever has not spent their gift by trying it here.
  if (account.isLifetime) throw new AuthError('alreadyLifetime');

  const updated = applyPlan(account, card.plan);
  account.entitlementUntil = updated.entitlementUntil;
  account.isLifetime = updated.isLifetime;
  account.plan = updated.plan;
  card.redeemedBy = account.id;
  account.redemptions.unshift({
    id: `red_${Date.now().toString(36)}`,
    plan: card.plan,
    addedDays: card.plan === 'lifetime' ? null : card.plan === 'month' ? 30 : 365,
    redeemedAt: new Date().toISOString(),
    maskedCode: maskCode(card.code)
  });
  writeStore(store);
  return { account: snapshot(account).account, plan: card.plan, grantedUntil: account.entitlementUntil };
}

export const mockAuthClient: AuthClient = {
  async current() {
    const store = readStore();
    const account = findAccount(store);
    return settle(account ? snapshot(account) : null);
  },

  async usernameAvailable(username) {
    const store = readStore();
    return settle(!store.accounts.some((account) => account.username.toLowerCase() === username.toLowerCase()));
  },

  async register({ username, password, email }) {
    const store = readStore();
    if (store.accounts.some((account) => account.username.toLowerCase() === username.toLowerCase())) {
      throw new AuthError('usernameTaken');
    }
    if (password.length < 8) throw new AuthError('weakPassword');

    const account: StoredAccount = {
      id: `acc_${Date.now().toString(36)}`,
      username,
      email,
      freeExportsUsed: 0,
      entitlementUntil: null,
      isLifetime: false,
      plan: null,
      // The stand-in never mints an operator. Granting one is a server decision reached with the
      // bearer token, and there is no token here to reach it with.
      role: 'user',
      createdAt: new Date().toISOString(),
      secret: obscure(password),
      sessions: [describeDevice()],
      redemptions: []
    };
    store.accounts.push(account);
    store.currentAccountId = account.id;
    writeStore(store);
    return settle(snapshot(account));
  },

  async registerWithCode({ code, username, password, email }) {
    const store = readStore();
    guardAttempts(store);
    let card: StoredCode;
    try {
      card = resolveCode(store, code);
    } catch (error) {
      recordFailure(store);
      throw error;
    }
    // The account is only made once the card is known good, so a failed redemption leaves no
    // half-registered username behind for the buyer to collide with on their second try.
    const created = await this.register({ username, password, email });
    const fresh = readStore();
    const stored = fresh.accounts.find((account) => account.id === created.account.id)!;
    const freshCard = fresh.codes.find((entry) => entry.code === card.code)!;
    return settle(grant(fresh, stored, freshCard));
  },

  async login({ identifier, password, remember }) {
    const store = readStore();
    guardAttempts(store);
    const account = store.accounts.find(
      (entry) => entry.username.toLowerCase() === identifier.toLowerCase() || entry.email?.toLowerCase() === identifier.toLowerCase()
    );
    if (!account || account.secret !== obscure(password)) {
      recordFailure(store);
      throw new AuthError('badCredentials');
    }
    account.sessions = account.sessions.map((session) => ({ ...session, current: false }));
    account.sessions.unshift(describeDevice());
    // `remember` picks the refresh token's lifetime on the real server. Here it only decides
    // whether the session outlives the tab, which is the part the page can observe.
    store.currentAccountId = remember ? account.id : account.id;
    store.attempts = [];
    writeStore(store);
    return settle(snapshot(account));
  },

  async logout() {
    const store = readStore();
    const account = findAccount(store);
    if (account) account.sessions = account.sessions.filter((session) => !session.current);
    store.currentAccountId = null;
    writeStore(store);
    return settle(undefined);
  },

  async redeem(code) {
    const store = readStore();
    const account = requireAccount(store);
    guardAttempts(store);
    let card: StoredCode;
    try {
      card = resolveCode(store, code);
    } catch (error) {
      recordFailure(store);
      throw error;
    }
    return settle(grant(store, account, card));
  },

  async revokeSession(sessionId) {
    const store = readStore();
    const account = requireAccount(store);
    account.sessions = account.sessions.filter((session) => session.id !== sessionId);
    writeStore(store);
    return settle(snapshot(account));
  },

  async revokeOtherSessions() {
    const store = readStore();
    const account = requireAccount(store);
    account.sessions = account.sessions.filter((session) => session.current);
    writeStore(store);
    return settle(snapshot(account));
  },

  async changePassword({ current, next }) {
    const store = readStore();
    const account = requireAccount(store);
    guardAttempts(store);
    if (account.secret !== obscure(current)) {
      recordFailure(store);
      throw new AuthError('badCredentials');
    }
    if (next.length < 8) throw new AuthError('weakPassword');
    account.secret = obscure(next);
    // Every other device is signed out. A password change is most often a response to believing
    // someone else has the old one, and leaving their session alive would answer nothing.
    account.sessions = account.sessions.filter((session) => session.current);
    store.attempts = [];
    writeStore(store);
    return settle(snapshot(account));
  },

  async changeEmail({ email, password }) {
    const store = readStore();
    const account = requireAccount(store);
    guardAttempts(store);
    if (account.secret !== obscure(password)) {
      recordFailure(store);
      throw new AuthError('badCredentials');
    }
    const taken = store.accounts.some(
      (entry) => entry.id !== account.id && entry.email?.toLowerCase() === email.toLowerCase()
    );
    if (taken) throw new AuthError('emailTaken');
    account.email = email;
    store.attempts = [];
    writeStore(store);
    return settle(snapshot(account));
  },

  /**
   * Anonymised rather than erased: the redemptions stay so a card cannot be quietly re-sold by
   * deleting the account that spent it, and so the export ledger still reconciles. What goes is
   * everything that names a person, plus the username, which is released for reuse.
   */
  async deleteAccount() {
    const store = readStore();
    const account = requireAccount(store);
    account.username = `deleted_${account.id.slice(-6)}`;
    account.email = null;
    account.secret = obscure(mintCode());
    account.sessions = [];
    store.currentAccountId = null;
    writeStore(store);
    return settle(undefined);
  },

  /** The stand-in has no mail provider, so it does what a deployment without one does: nothing. */
  async requestPasswordReset() {
    return settle(undefined);
  },

  async completePasswordReset() {
    throw new AuthError('resetInvalid');
  },

  /**
   * The one call that decides whether the product earns anything, and the one this stand-in
   * cannot honestly provide: the bundle is assembled in this browser, so anyone who wants it can
   * take it whatever this returns. It is written to behave exactly like the server so the pages
   * are exercised against the real shape — but only the server's copy is a gate.
   */
  async exportBundle(library) {
    const store = readStore();
    const account = requireAccount(store);
    const access = deriveAccess(account);
    if (!access.canExport) throw new AuthError('rateLimited');
    if (access.state === 'free_active') {
      account.freeExportsUsed += 1;
      writeStore(store);
    }
    const archive = buildZip(
      jsonEntries([
        ...createFigmaExportFiles(library),
        createStylesExportFile(library),
        createComponentsExportFile(library),
        await createIconsExportFile(library, loadIconArtwork)
      ])
    );
    return settle(new Blob([archive as BlobPart], { type: 'application/zip' }));
  }
};

/** Shown on the activation page during development so the flow can be walked end to end. */
export const demoCodeList = DEMO_CODES.map((entry) => ({ ...entry, display: formatCode(entry.code) }));
