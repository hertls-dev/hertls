import { describe, expect, it } from 'vitest';
import { translations } from '../i18n';

/**
 * A missing translation does not throw. It renders `undefined`, or silently falls through to
 * whatever the other language had, and it does so only on the screen nobody opened in that
 * language. The two trees are large and grow together, so the only reliable check is a
 * structural one.
 */
function paths(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value)) return [`${prefix}[]${value.length}`];
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => paths(child, prefix ? `${prefix}.${key}` : key));
}

const en = paths(translations.en).sort();
const zh = paths(translations.zh).sort();

describe('every string exists in both languages', () => {
  it('has no key in English that Chinese lacks', () => {
    expect(en.filter((key) => !zh.includes(key))).toEqual([]);
  });

  it('has no key in Chinese that English lacks', () => {
    expect(zh.filter((key) => !en.includes(key))).toEqual([]);
  });

  it('keeps arrays the same length, so a numbered list cannot lose a step', () => {
    const lengths = (keys: string[]) => keys.filter((key) => key.includes('[]'));
    expect(lengths(en)).toEqual(lengths(zh));
  });
});

describe('no string is empty or left in the wrong language', () => {
  function leaves(value: unknown, prefix = ''): Array<[string, string]> {
    if (typeof value === 'string') return [[prefix, value]];
    if (Array.isArray(value)) return value.flatMap((child, index) => leaves(child, `${prefix}[${index}]`));
    if (typeof value !== 'object' || value === null) return [];
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key));
  }

  it('ships no blank string in either language', () => {
    for (const language of ['en', 'zh'] as const) {
      const blank = leaves(translations[language])
        .filter(([, value]) => value.trim() === '')
        .map(([key]) => `${language}.${key}`);
      expect(blank).toEqual([]);
    }
  });

  it('keeps every placeholder a caller substitutes', () => {
    // `{roles}`, `{when}`, `{n}`, `{paint}` and friends are replaced by the component. A
    // translation that drops one renders the literal brace to the user.
    const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    const english = new Map(leaves(translations.en));
    for (const [key, value] of leaves(translations.zh)) {
      const source = english.get(key);
      if (source === undefined) continue;
      expect(placeholders(value), `zh.${key}`).toEqual(placeholders(source));
    }
  });
});

describe('wording that has to stay useful', () => {
  /**
   * The server answers one code for a spent, expired or unknown reset token, and that must not
   * change. The sentence shown for it is a different matter: the overwhelmingly common way to
   * reach it is clicking your own link a second time, after it worked. Copy that only says "ask
   * for a new one" sends that person to redo something already done.
   */
  it('tells someone who already succeeded to sign in, rather than to start over', () => {
    for (const language of ['en', 'zh'] as const) {
      const copy = translations[language].auth.errors.resetInvalid;
      const mentionsSigningIn = /sign in|登录/.test(copy);
      expect(mentionsSigningIn, `${language}.auth.errors.resetInvalid`).toBe(true);
    }
  });
});
