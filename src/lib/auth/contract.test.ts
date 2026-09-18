import { describe, expect, it } from 'vitest';
import { ERROR_STATUS, codeSchema, errorSchema, loginRequest, registerRequest, usernameSchema } from './contract';
import { mintCode } from '../activationCode';

describe('the code a request may carry', () => {
  it('accepts a card as it is printed, grouped and in either case', () => {
    const code = mintCode();
    const grouped = code.match(/.{4}/g)!.join('-').toLowerCase();
    expect(codeSchema.parse(grouped)).toBe(code);
  });

  it('refuses anything that is not sixteen symbols', () => {
    expect(codeSchema.safeParse('7K3M-9QRT').success).toBe(false);
  });
});

describe('what the server will store as a name', () => {
  it('takes the shape the account page renders', () => {
    expect(usernameSchema.safeParse('token_designer').success).toBe(true);
  });

  it('refuses the characters a URL or a shell would have to escape', () => {
    for (const bad of ['two words', 'a/b', 'hi!', 'ab']) {
      expect(usernameSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe('requests', () => {
  it('lets an account be opened without an email, and knows that is a null not a blank', () => {
    expect(registerRequest.safeParse({ username: 'designer', password: 'correct horse', email: null }).success).toBe(true);
    expect(registerRequest.safeParse({ username: 'designer', password: 'correct horse', email: '' }).success).toBe(false);
  });

  it('holds the line at eight characters', () => {
    expect(registerRequest.safeParse({ username: 'designer', password: 'short', email: null }).success).toBe(false);
  });

  it('does not ask the client which kind of identifier it is sending', () => {
    expect(loginRequest.safeParse({ identifier: 'a@b.com', password: 'x', remember: true }).success).toBe(true);
    expect(loginRequest.safeParse({ identifier: 'designer', password: 'x', remember: true }).success).toBe(true);
  });
});

describe('errors', () => {
  it('carries a retry in seconds only where a caller can act on one', () => {
    expect(errorSchema.parse({ error: 'rateLimited', retryAfter: 900 }).retryAfter).toBe(900);
    expect(errorSchema.parse({ error: 'notFound' }).retryAfter).toBeUndefined();
  });

  it('answers a refused export with the same status as a refused attempt, since both mean stop', () => {
    expect(ERROR_STATUS.rateLimited).toBe(429);
  });

  it('gives an unissued code and a revoked one one status between them', () => {
    // They are one answer on purpose: a client that could tell them apart could enumerate.
    expect(ERROR_STATUS.notFound).toBe(404);
  });
});
