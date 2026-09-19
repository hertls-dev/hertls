/**
 * Everything the server does with secrets, using only WebCrypto — which is all a Worker has.
 *
 * Passwords are stretched with PBKDF2-HMAC-SHA256 rather than argon2id. Argon2 is the better
 * choice and is not reachable here without shipping a WASM build.
 *
 * 100,000 is not a judgement, it is the ceiling: Workers' WebCrypto refuses anything above it
 * outright — `NotSupportedError: iteration counts above 100000 are not supported`. OWASP asks for
 * 210,000 for PBKDF2-HMAC-SHA256, so this is weaker than it should be, and the honest remedy is
 * argon2id compiled to WASM rather than a number changed here. The stored format carries its own
 * parameters precisely so that swap can be a rehash on next login rather than a reset for
 * everyone.
 *
 * Local Miniflare accepts higher counts, which is how 210,000 reached production and failed on
 * the first real registration.
 */
const PBKDF2_ITERATIONS = 100_000;
const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

/** URL- and CSV-safe, so a token can sit in a header and a code can sit in a spreadsheet. */
export function randomToken(bytes = 32): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return toBase64(buffer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * `pbkdf2$<iterations>$<salt>$<hash>`. The parameters travel with the hash so raising the cost
 * later does not invalidate every existing password.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await derive(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, expected] = stored.split('$');
  if (scheme !== 'pbkdf2') return false;
  const actual = await derive(password, fromBase64(salt), Number(iterations));
  return timingSafeEqual(actual, fromBase64(expected));
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return new Uint8Array(bits);
}

/**
 * Activation codes are looked up by HMAC, never stored in the clear. The pepper lives in the
 * Worker's secrets rather than the database, so a leaked dump is a list of hashes an attacker
 * cannot compute the inputs to — even though the input space is only 75 bits.
 */
export async function hashCode(code: string, pepper: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(code));
  return toBase64(new Uint8Array(signature));
}

/** Refresh tokens are stored hashed too: a database read must not yield a usable session. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token));
  return toBase64(new Uint8Array(digest));
}

/**
 * Compared in constant time. A byte-by-byte comparison that returns early leaks, through timing,
 * how much of a guess was right — which is enough to reconstruct a token one byte at a time.
 */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
  return difference === 0;
}
