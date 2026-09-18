/**
 * Activation codes are printed on cards and typed back in by hand, so the format is chosen for
 * the transcription rather than for the database: Crockford Base32 drops the four characters
 * people confuse (I, L, O, U), and the decoder folds the confusable ones back rather than
 * rejecting them — someone reading `I` off a card meant `1`, and telling them otherwise is a
 * support ticket, not a security measure.
 *
 * The last character is a check symbol. It exists so a mistyped code is caught in the input
 * itself, before a request is spent: the redeem endpoint is rate limited to blunt enumeration,
 * and a budget of five attempts an hour is far too small to also absorb typos.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const VALUES = new Map([...ALPHABET].map((symbol, index) => [symbol, index]));

/** 15 payload symbols (75 bits) plus one check symbol. */
export const CODE_LENGTH = 16;
export const GROUP_SIZE = 4;
export const GROUP_COUNT = CODE_LENGTH / GROUP_SIZE;

/**
 * Folds what a person is likely to have typed onto what the alphabet can represent: case is
 * ignored, separators and spaces are dropped, and the excluded letters collapse onto the digits
 * they were excluded for resembling. `U` has no digit to fold onto — it is excluded to keep
 * generated codes from spelling anything unfortunate, so seeing one means a genuine misread and
 * it is left in place to fail validation.
 */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
    .slice(0, CODE_LENGTH);
}

/** `7K3M9QRT2XHV8N4F` -> `7K3M-9QRT-2XHV-8N4F`, for display and for the printed card. */
export function formatCode(input: string): string {
  const normalized = normalizeCode(input);
  const groups: string[] = [];
  for (let index = 0; index < normalized.length; index += GROUP_SIZE) {
    groups.push(normalized.slice(index, index + GROUP_SIZE));
  }
  return groups.join('-');
}

/** The last four symbols, for receipts and support: enough to match a card, useless if leaked. */
export function maskCode(input: string): string {
  const normalized = normalizeCode(input);
  const tail = normalized.slice(-GROUP_SIZE);
  return [...Array(GROUP_COUNT - 1).fill('·'.repeat(GROUP_SIZE)), tail].join('-');
}

/**
 * Position-weighted sum mod 32. Weighting by position is what makes it catch a transposition —
 * an unweighted sum is blind to the order of the symbols, and swapping two of them is the second
 * most common way to copy a code wrong after misreading a single character.
 */
function checkSymbol(payload: string): string | null {
  let sum = 0;
  for (let index = 0; index < payload.length; index += 1) {
    const value = VALUES.get(payload[index]);
    if (value === undefined) return null;
    sum += value * (index + 1);
  }
  return ALPHABET[sum % ALPHABET.length];
}

export type CodeShape = 'incomplete' | 'malformed' | 'valid';

/**
 * Local-only. A `valid` shape means the code could exist, never that it does: whether it was
 * issued, is unused and is still in its redemption window is the server's answer alone.
 */
export function inspectCode(input: string): CodeShape {
  const normalized = normalizeCode(input);
  if (normalized.length < CODE_LENGTH) return 'incomplete';
  const expected = checkSymbol(normalized.slice(0, CODE_LENGTH - 1));
  if (expected === null) return 'malformed';
  return expected === normalized[CODE_LENGTH - 1] ? 'valid' : 'malformed';
}

/**
 * Mints a code with a valid check symbol. This lives here so the generator and the validator can
 * never drift apart; issuing real cards is the server's job, and it must use the same rule.
 */
export function mintCode(random: () => number = Math.random): string {
  let payload = '';
  for (let index = 0; index < CODE_LENGTH - 1; index += 1) {
    payload += ALPHABET[Math.floor(random() * ALPHABET.length)];
  }
  return payload + checkSymbol(payload)!;
}
