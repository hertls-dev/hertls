import { ERROR_STATUS } from '../../src/lib/auth/contract';

export type FailureCode = keyof typeof ERROR_STATUS;

/** Thrown anywhere in a handler; turned into the one error shape the client parses. */
export class ApiError extends Error {
  constructor(
    readonly code: FailureCode,
    readonly retryAfter?: number
  ) {
    super(code);
  }
}

export function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'content-type': 'application/json; charset=utf-8', ...init.headers }
  });
}

export function failure(error: ApiError): Response {
  return json(
    { error: error.code, ...(error.retryAfter ? { retryAfter: error.retryAfter } : {}) },
    {
      status: ERROR_STATUS[error.code],
      headers: error.retryAfter ? { 'retry-after': String(error.retryAfter) } : {}
    }
  );
}

/**
 * Credentials travel as cookies rather than as a token the page keeps, so a script injected into
 * the page cannot read them. That choice is what makes the `SameSite` attribute load-bearing, and
 * it is why the app and the API are expected to be served from one origin.
 */
export function sessionCookie(token: string, maxAgeSeconds: number): string {
  return [
    `hertls_session=${token}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`
  ].join('; ');
}

export function clearedCookie(): string {
  return 'hertls_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}

/**
 * The limiter keys on the caller's address and on what they are trying to do, so exhausting the
 * redeem budget does not also lock the account out of signing in.
 */
export function clientAddress(request: Request): string {
  return request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
}
