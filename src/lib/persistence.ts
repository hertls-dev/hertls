import type { TokenLibrary } from '../domain/types';

/**
 * The library lived in `useState` alone, so a refresh threw away every colour seed, semantic
 * mapping and component token a designer had set. Nothing about the work is server-side, so
 * the browser is the only place it can survive — and one key in localStorage is enough.
 *
 * The saved shape is trusted no further than it can be checked. It was written by an older
 * build of this app, possibly one with a different token model, and restoring a half-matching
 * object would surface as a blank panel or a crash far from here. So a restore that does not
 * look like a library is discarded and the caller falls back to a freshly built one.
 */
const STORAGE_KEY = 'hertls.library';

/**
 * Bumped whenever a change to the model would make an older save wrong rather than merely
 * incomplete. A save from a different revision is dropped, not migrated: a token library is
 * cheap to rebuild from the panels and expensive to debug when it is subtly wrong.
 */
const STORAGE_REVISION = 1;

interface StoredLibrary {
  revision: number;
  savedAt: string;
  library: TokenLibrary;
}

function looksLikeLibrary(value: unknown): value is TokenLibrary {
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

/**
 * Every call is guarded: Safari's private mode throws on access rather than returning null,
 * and a user who has blocked site data should get an app that forgets, not one that fails.
 */
export function loadLibrary(): TokenLibrary | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredLibrary>;
    if (parsed.revision !== STORAGE_REVISION) return null;
    return looksLikeLibrary(parsed.library) ? parsed.library : null;
  } catch {
    return null;
  }
}

export function saveLibrary(library: TokenLibrary): void {
  try {
    const payload: StoredLibrary = { revision: STORAGE_REVISION, savedAt: new Date().toISOString(), library };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Out of quota, or storage denied. The session still works; only the refresh is lost.
  }
}

export function clearLibrary(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do — if it cannot be removed it was never readable either.
  }
}

/** When the save was written, for telling a designer what they are about to discard. */
export function savedAt(): string | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLibrary>;
    return typeof parsed.savedAt === 'string' ? parsed.savedAt : null;
  } catch {
    return null;
  }
}
