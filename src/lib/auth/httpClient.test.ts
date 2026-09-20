import { afterEach, describe, expect, it, vi } from 'vitest';
import { httpAuthClient } from './httpClient';
import { AuthError } from './types';

/** Stands in for the network. Each test says what the server answered, and nothing else. */
function serve(status: number, body: unknown, type = 'application/json') {
  globalThis.fetch = vi.fn(
    async () =>
      new Response(type === 'application/json' ? JSON.stringify(body) : (body as BodyInit), {
        status,
        headers: { 'content-type': type }
      })
  ) as typeof fetch;
}

const CODE = '7K3M9QRT2XHV8N4F';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('failures', () => {
  it('turns the code the server sent into the error the pages already handle', async () => {
    serve(409, { error: 'alreadyRedeemed' });
    await expect(httpAuthClient.redeem(CODE)).rejects.toMatchObject({ code: 'alreadyRedeemed' });
  });

  it('carries the retry through, so the page can name a number', async () => {
    serve(429, { error: 'rateLimited', retryAfter: 900 });
    await expect(httpAuthClient.redeem(CODE)).rejects.toMatchObject({ code: 'rateLimited', retryAfter: 900 });
  });

  it('does not dress an unreadable failure up as a credential problem', async () => {
    serve(502, '<html>gateway</html>', 'text/html');
    const failure = await httpAuthClient.redeem(CODE).catch((error) => error);
    expect(failure).not.toBeInstanceOf(AuthError);
  });
});

describe('when something other than the API answers', () => {
  it('says so, rather than reporting a successful request that is not JSON', async () => {
    // Vite serves the SPA's index.html for /api/... at status 200 when no proxy is configured.
    // That used to surface three layers later as "could not reach the server".
    serve(200, '<!doctype html><title>Hertls</title>', 'text/html');
    await expect(httpAuthClient.current()).rejects.toThrow(/Is the API proxied/);
  });
});

describe('the reset link', () => {
  it('reports a spent, expired and unknown token identically, whatever the server knew', async () => {
    // One code for all three: anything finer turns the endpoint into a way of telling a real
    // token from a made-up one.
    serve(410, { error: 'resetInvalid' });
    await expect(httpAuthClient.completePasswordReset({ token: 'x'.repeat(20), password: 'a-new-password' }))
      .rejects.toMatchObject({ code: 'resetInvalid' });
  });
});

describe('sessions', () => {
  it('accepts an empty success response when signing out', async () => {
    globalThis.fetch = vi.fn(async () => new Response(null, { status: 204 })) as typeof fetch;
    await expect(httpAuthClient.logout()).resolves.toBeUndefined();
  });

  it('reads no session as nobody being signed in, rather than as an error', async () => {
    serve(401, { error: 'badCredentials' });
    await expect(httpAuthClient.current()).resolves.toBeNull();
  });

  it('refuses a snapshot that does not match the contract, at the boundary', async () => {
    // A server that starts sending `isLifetime: 1` has to fail here, not three components later
    // where it surfaces as a badge that quietly stopped rendering.
    serve(200, {
      account: {
        id: 'a',
        username: 'u',
        email: null,
        freeExportsUsed: 0,
        entitlementUntil: null,
        isLifetime: 1,
        plan: null,
        role: 'user',
        createdAt: '2026-09-18T00:00:00.000Z'
      },
      sessions: [],
      redemptions: []
    });
    await expect(httpAuthClient.current()).rejects.toThrow();
  });
});

describe('the bundle', () => {
  it('comes back as bytes, with nothing in the way of them', async () => {
    serve(200, 'PK-stub-archive', 'application/zip');
    const blob = await httpAuthClient.exportBundle({} as never);
    expect(await blob.text()).toContain('PK');
  });
});
