import { describe, expect, it } from 'vitest';
import {
  CODE_LENGTH,
  formatCode,
  inspectCode,
  maskCode,
  mintCode,
  normalizeCode
} from './activationCode';

/** Deterministic stand-in for Math.random, so a minted code is the same one every run. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

describe('normalizeCode', () => {
  it('accepts what someone typed rather than what the alphabet wanted', () => {
    expect(normalizeCode('7k3m-9qrt 2xhv_8n4f')).toBe('7K3M9QRT2XHV8N4F');
  });

  it('folds the letters the alphabet excludes onto the digits they resemble', () => {
    expect(normalizeCode('IL0O')).toBe('1100');
  });

  it('leaves U alone, because no digit is what the reader meant', () => {
    expect(normalizeCode('U')).toBe('U');
  });

  it('never yields more than one code, however much is pasted', () => {
    expect(normalizeCode('A'.repeat(40))).toHaveLength(CODE_LENGTH);
  });
});

describe('inspectCode', () => {
  const code = mintCode(sequence(7));

  it('mints codes it agrees are well formed', () => {
    expect(inspectCode(code)).toBe('valid');
  });

  it('holds its verdict until the last symbol is in', () => {
    expect(inspectCode(code.slice(0, CODE_LENGTH - 1))).toBe('incomplete');
  });

  it('catches a single mistyped symbol', () => {
    const wrong = code[0] === '0' ? '1' : '0';
    expect(inspectCode(wrong + code.slice(1))).toBe('malformed');
  });

  it('catches two adjacent symbols swapped, which an unweighted sum would miss', () => {
    const pair = [...code].findIndex((symbol, index) => index > 0 && symbol !== code[index - 1]);
    const swapped = [...code];
    [swapped[pair - 1], swapped[pair]] = [swapped[pair], swapped[pair - 1]];
    expect(inspectCode(swapped.join(''))).toBe('malformed');
  });

  it('rejects a symbol outside the alphabet', () => {
    expect(inspectCode('U' + code.slice(1))).toBe('malformed');
  });

  it('reads a code back in the shape it was shown in', () => {
    expect(inspectCode(formatCode(code))).toBe('valid');
  });
});

describe('display', () => {
  it('groups a code the way the card prints it', () => {
    expect(formatCode('7K3M9QRT2XHV8N4F')).toBe('7K3M-9QRT-2XHV-8N4F');
  });

  it('keeps only the last group, so a leaked receipt is worth nothing', () => {
    expect(maskCode('7K3M9QRT2XHV8N4F')).toBe('····-····-····-8N4F');
  });
});
