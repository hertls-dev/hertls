import { z } from 'zod';
import type { Account, AuthSnapshot, DeviceSession, RedeemResult, Redemption } from './types';

/**
 * The wire format, as schemas rather than as prose. The server validates requests against these
 * and the client validates responses, so the two cannot drift silently — and the type assertions
 * at the bottom make `tsc` fail if a schema stops matching the domain type the app is written
 * against, which is the drift a hand-written document cannot catch.
 *
 * Nothing here is a description of the mock. It is what the real endpoints must speak.
 */

/** Usernames are an identifier, not a display name: the charset is what a URL and a shell can carry. */
export const usernameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^\w+$/, 'letters, numbers and underscores only');

/**
 * Length is the only rule. Composition rules ("one capital, one symbol") push people towards
 * `Password1!` and towards writing it down; they cost more entropy than they add.
 */
export const passwordSchema = z.string().min(8).max(200);

export const emailSchema = z.string().email().max(254);

/** Accepted in any grouping and any case; the server normalises before it looks anything up. */
export const codeSchema = z
  .string()
  .transform((value) => value.toUpperCase().replace(/[^0-9A-Z]/g, ''))
  .refine((value) => value.length === 16, 'a code is 16 characters');

export const planSchema = z.enum(['month', 'year', 'lifetime']);

export const accountSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string().nullable(),
  freeExportsUsed: z.number().int().min(0),
  entitlementUntil: z.string().datetime().nullable(),
  isLifetime: z.boolean(),
  plan: planSchema.nullable(),
  role: z.enum(['user', 'admin']),
  createdAt: z.string().datetime()
});

export const deviceSessionSchema = z.object({
  id: z.string(),
  label: z.string(),
  agent: z.string(),
  lastSeenAt: z.string().datetime(),
  current: z.boolean()
});

export const redemptionSchema = z.object({
  id: z.string(),
  plan: planSchema,
  addedDays: z.number().int().positive().nullable(),
  redeemedAt: z.string().datetime(),
  /** Masked at the server. The unmasked code is never sent back, to anyone, ever. */
  maskedCode: z.string()
});

export const authSnapshotSchema = z.object({
  account: accountSchema,
  sessions: z.array(deviceSessionSchema),
  redemptions: z.array(redemptionSchema)
});

export const redeemResultSchema = z.object({
  account: accountSchema,
  plan: planSchema,
  grantedUntil: z.string().datetime().nullable()
});

/* Requests ------------------------------------------------------------------ */

export const registerRequest = z.object({
  username: usernameSchema,
  password: passwordSchema,
  email: emailSchema.nullable()
});

export const registerWithCodeRequest = registerRequest.extend({ code: codeSchema });

export const loginRequest = z.object({
  /** A username or an email. The server tries both; the failure message never says which matched. */
  identifier: z.string().min(1).max(254),
  password: z.string().min(1).max(200),
  remember: z.boolean()
});

export const redeemRequest = z.object({ code: codeSchema });

export const changePasswordRequest = z.object({
  current: z.string().min(1).max(200),
  next: passwordSchema
});

export const changeEmailRequest = z.object({
  email: emailSchema,
  /** Re-authentication. A live session is not enough to take ownership of the recovery address. */
  password: z.string().min(1).max(200)
});

/**
 * The export request carries the whole token spec, because the server assembles the bundle. That
 * is the point: a gate in front of a bundle the browser built is decoration, and this is the only
 * shape that makes the quota real.
 */
export const exportRequest = z.object({ library: z.unknown() });

/**
 * Minting. `quantity` is capped because a batch is written in one statement and returned in one
 * CSV; larger print runs are several batches, which is also how they are tracked.
 */
export const mintRequest = z.object({
  plan: planSchema,
  quantity: z.number().int().min(1).max(500),
  /** Where the QR code points. Must be the origin the app is actually served from. */
  origin: z.string().url(),
  channel: z.string().max(80).optional(),
  note: z.string().max(200).optional(),
  /** A deadline for redeeming the card, separate from what it then grants. */
  redeemableUntil: z.string().datetime().optional()
});

export const forgotRequest = z.object({
  /** A username or an email; the reply is the same either way, and says nothing about either. */
  identifier: z.string().min(1).max(254),
  language: z.enum(['en', 'zh'])
});

export const resetRequest = z.object({
  token: z.string().min(16).max(200),
  password: passwordSchema
});

/** Promoting or demoting an operator. Only ever reached with the bearer token — see `AdminEnv`. */
export const roleRequest = z.object({ role: z.enum(['user', 'admin']) });

/* Errors -------------------------------------------------------------------- */

/**
 * The failures a client is allowed to see, and the HTTP status each arrives with. `notFound`
 * covers both an unissued code and a revoked one on purpose — a client that could tell them
 * apart could enumerate the issued ones.
 */
export const ERROR_STATUS = {
  notFound: 404,
  alreadyRedeemed: 409,
  windowExpired: 410,
  alreadyLifetime: 409,
  badCredentials: 401,
  usernameTaken: 409,
  emailTaken: 409,
  weakPassword: 422,
  malformedLibrary: 422,
  paymentMethodDisabled: 409,
  paymentProviderNotConfigured: 424,
  paymentPriceInvalid: 422,
  /** The reset link was already used, has expired, or never existed. One answer for all three. */
  resetInvalid: 410,
  /** Also the status for an export refused for want of quota: the fix is payment, not retry. */
  rateLimited: 429
} as const;

export const errorSchema = z.object({
  error: z.enum(Object.keys(ERROR_STATUS) as [keyof typeof ERROR_STATUS]),
  /** Seconds. Present on 429 so the page can name a number instead of saying "later". */
  retryAfter: z.number().int().positive().optional()
});

/**
 * Attempts per hour, keyed on IP and account together. The code endpoints are deliberately the
 * tightest: sixteen Crockford symbols is 75 bits of payload, and the only way that becomes
 * guessable is if the server lets someone guess quickly.
 */
export const RATE_LIMITS = {
  'POST /codes/redeem': 5,
  'POST /auth/redeem-register': 5,
  'POST /auth/login': 10,
  'POST /auth/forgot': 5,
  'POST /auth/password': 5,
  'POST /auth/email': 5,
  'GET /auth/username-available': 30
} as const;

/* Drift guards --------------------------------------------------------------- */

/**
 * These assign each inferred schema type to the domain type and back. Either direction failing is
 * a compile error, which is what stops the wire format and the app's model from parting ways.
 */
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;

export const _accountMatches: Exact<z.infer<typeof accountSchema>, Account> = true;
export const _sessionMatches: Exact<z.infer<typeof deviceSessionSchema>, DeviceSession> = true;
export const _redemptionMatches: Exact<z.infer<typeof redemptionSchema>, Redemption> = true;
export const _snapshotMatches: Exact<z.infer<typeof authSnapshotSchema>, AuthSnapshot> = true;
export const _redeemMatches: Exact<z.infer<typeof redeemResultSchema>, RedeemResult> = true;
