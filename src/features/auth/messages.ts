import { AuthError } from '../../lib/auth/types';
import type { AppCopy } from '../../i18n';

/**
 * One place turns a failure into words, because the wording is part of the design: `notFound`
 * deliberately reads the same for a code that never existed and one that was revoked, and the
 * rate-limit message carries a real number of minutes rather than "later".
 */
export function describeAuthError(error: unknown, copy: AppCopy): string {
  if (!(error instanceof AuthError)) return copy.auth.errors.network;
  if (error.code === 'rateLimited') {
    const minutes = Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60));
    return copy.auth.errors.rateLimited.replace('{minutes}', String(minutes));
  }
  return copy.auth.errors[error.code];
}

/** Purely advisory, and labelled as such: length first, then whether more than one kind of character appears. */
export function passwordStrength(password: string): 'weak' | 'fair' | 'strong' {
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((pattern) => pattern.test(password)).length;
  if (password.length < 8) return 'weak';
  if (password.length >= 14 && kinds >= 3) return 'strong';
  if (kinds >= 2) return 'fair';
  return 'weak';
}

/**
 * `?next=` is attacker-controlled. Only a path on this origin is ever followed: a value starting
 * `//` is a protocol-relative URL to somewhere else, which is exactly what an open redirect is.
 */
export function safeNext(next: string | null, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return fallback;
  return next;
}
