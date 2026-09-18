import { formatCode, mintCode } from '../activationCode';
import type { Plan } from './types';

/**
 * Minting a batch of cards, and the one artefact that carries them in the clear.
 *
 * The plaintext exists exactly once: in the CSV this produces. The database stores only an HMAC
 * of each code, so there is no endpoint and no query — for support, for the operator, for anyone
 * — that can read a code back. Losing this file means reprinting the batch, which is the trade
 * being made on purpose.
 */
export interface MintedCard {
  code: string;
  display: string;
  url: string;
}

/**
 * Codes come from `crypto.getRandomValues`, never from a counter. Sequential issuance means that
 * holding one card tells you what the next one is, and no amount of rate limiting repairs that.
 */
export function mintBatch(count: number, origin: string): MintedCard[] {
  const random = () => {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    // Scaled to [0, 1) the same way Math.random is, so `mintCode` needs no separate code path
    // for the real generator and the seeded one the demo cards use.
    return buffer[0] / 4_294_967_296;
  };

  const seen = new Set<string>();
  const cards: MintedCard[] = [];
  while (cards.length < count) {
    const code = mintCode(random);
    // 75 bits makes a collision vanishingly unlikely; a unique index would reject one anyway, and
    // a batch that silently came up short would be found at the printer.
    if (seen.has(code)) continue;
    seen.add(code);
    const display = formatCode(code);
    cards.push({ code, display, url: `${origin}/activate?code=${code}` });
  }
  return cards;
}

/**
 * The QR code on a card encodes `url`, so scanning it opens the activation page with the code
 * already filled in — sixteen characters nobody has to read off a card and type.
 */
export function toCsv(batchId: string, plan: Plan, cards: MintedCard[]): string {
  const rows = [
    ['batch', 'plan', 'code', 'display', 'url'],
    ...cards.map((card) => [batchId, plan, card.code, card.display, card.url])
  ];
  // Quoted throughout rather than only where needed: a URL that gains a comma later should not
  // quietly shift every column after it.
  return rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\r\n') + '\r\n';
}
