import type { TokenLibrary } from './types';

/**
 * Whether a value is shaped like a library, checked rather than assumed.
 *
 * Two callers need this and neither can trust its input: a restore reads whatever an older build
 * of the app left in localStorage, and the export endpoint reads whatever was posted to it. In
 * both cases a half-matching object surfaces far from here — as a blank panel, or as a 500 from a
 * builder that mapped over something undefined.
 */
export function looksLikeTokenLibrary(value: unknown): value is TokenLibrary {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<TokenLibrary>;
  return (
    typeof candidate.meta === 'object' &&
    candidate.meta !== null &&
    typeof candidate.variables === 'object' &&
    candidate.variables !== null &&
    Array.isArray(candidate.variables.collections) &&
    typeof candidate.styles === 'object' &&
    candidate.styles !== null &&
    Array.isArray(candidate.bindings)
  );
}
