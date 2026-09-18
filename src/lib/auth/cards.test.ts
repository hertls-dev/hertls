import { describe, expect, it } from 'vitest';
import { mintBatch, toCsv } from './cards';
import { inspectCode } from '../activationCode';

describe('minting', () => {
  const cards = mintBatch(50, 'https://hertls.app');

  it('mints exactly what was asked for', () => {
    expect(cards).toHaveLength(50);
  });

  it('mints codes the input will accept', () => {
    for (const card of cards) expect(inspectCode(card.code)).toBe('valid');
  });

  it('never repeats one inside a batch', () => {
    expect(new Set(cards.map((card) => card.code)).size).toBe(50);
  });

  it('does not issue in sequence, so one card says nothing about the next', () => {
    // A counter would make consecutive codes share almost every symbol. Random ones share
    // roughly one in 32 by position; anything close to all of them means a counter crept in.
    const [first, second] = cards;
    const shared = [...first.code].filter((symbol, index) => symbol === second.code[index]).length;
    expect(shared).toBeLessThan(8);
  });

  it('carries a link that fills the code in for whoever scans it', () => {
    expect(cards[0].url).toBe(`https://hertls.app/activate?code=${cards[0].code}`);
  });
});

describe('the CSV, which is the only place a code exists in the clear', () => {
  const cards = mintBatch(2, 'https://hertls.app');
  const csv = toCsv('bat_1', 'year', cards);

  it('names its columns', () => {
    expect(csv.split('\r\n')[0]).toBe('"batch","plan","code","display","url"');
  });

  it('carries one row per card, and a trailing newline', () => {
    expect(csv.trimEnd().split('\r\n')).toHaveLength(3);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('prints the grouped form beside the raw one, because that is what goes on the card', () => {
    expect(csv).toContain(`"${cards[0].display}"`);
  });

  it('quotes every cell, so a comma appearing later cannot shift the columns', () => {
    expect(csv).not.toMatch(/,(?!")/);
  });
});
