import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authClient, type AuthClient } from './index';
import { deriveAccess, type Access } from './entitlement';
import type { AuthSnapshot, RedeemResult } from './types';
import type { TokenLibrary } from '../../domain/types';

interface AuthContextValue {
  /** Null once loaded and signed out; the `loading` flag is what distinguishes "not yet known". */
  snapshot: AuthSnapshot | null;
  loading: boolean;
  /** Null while signed out: an unauthenticated visitor has no quota to spend, only one to earn. */
  access: Access | null;
  register: AuthClient['register'];
  registerWithCode: AuthClient['registerWithCode'];
  login: AuthClient['login'];
  logout: () => Promise<void>;
  redeem: (code: string) => Promise<RedeemResult>;
  revokeSession: (sessionId: string) => Promise<void>;
  revokeOtherSessions: () => Promise<void>;
  changePassword: (input: { current: string; next: string }) => Promise<void>;
  changeEmail: (input: { email: string; password: string }) => Promise<void>;
  deleteAccount: () => Promise<void>;
  requestPasswordReset: AuthClient['requestPasswordReset'];
  completePasswordReset: AuthClient['completePasswordReset'];
  exportBundle: (library: TokenLibrary) => Promise<Blob>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children, client = authClient }: { children: ReactNode; client?: AuthClient }) {
  const [snapshot, setSnapshot] = useState<AuthSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    client
      .current()
      .then((value) => {
        if (live) setSnapshot(value);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [client]);

  /**
   * Recomputed on every render rather than stored: it is a function of the clock as much as of
   * the account, and an entitlement that lapsed while the tab sat open should not keep reporting
   * days left because nothing happened to invalidate a memo.
   */
  const access = snapshot ? deriveAccess(snapshot.account) : null;

  const register = useCallback<AuthClient['register']>(
    async (input) => {
      const next = await client.register(input);
      setSnapshot(next);
      return next;
    },
    [client]
  );

  const registerWithCode = useCallback<AuthClient['registerWithCode']>(
    async (input) => {
      const result = await client.registerWithCode(input);
      setSnapshot(await client.current());
      return result;
    },
    [client]
  );

  const login = useCallback<AuthClient['login']>(
    async (input) => {
      const next = await client.login(input);
      setSnapshot(next);
      return next;
    },
    [client]
  );

  const logout = useCallback(async () => {
    await client.logout();
    setSnapshot(null);
  }, [client]);

  const redeem = useCallback(
    async (code: string) => {
      const result = await client.redeem(code);
      setSnapshot(await client.current());
      return result;
    },
    [client]
  );

  const revokeSession = useCallback(
    async (sessionId: string) => {
      setSnapshot(await client.revokeSession(sessionId));
    },
    [client]
  );

  const revokeOtherSessions = useCallback(async () => {
    setSnapshot(await client.revokeOtherSessions());
  }, [client]);

  const changePassword = useCallback(
    async (input: { current: string; next: string }) => {
      setSnapshot(await client.changePassword(input));
    },
    [client]
  );

  const changeEmail = useCallback(
    async (input: { email: string; password: string }) => {
      setSnapshot(await client.changeEmail(input));
    },
    [client]
  );

  const deleteAccount = useCallback(async () => {
    await client.deleteAccount();
    setSnapshot(null);
  }, [client]);

  const requestPasswordReset = useCallback<AuthClient['requestPasswordReset']>((input) => client.requestPasswordReset(input), [client]);

  const completePasswordReset = useCallback<AuthClient['completePasswordReset']>(
    async (input) => {
      await client.completePasswordReset(input);
      // Every session was revoked, this one included, so the app must stop believing otherwise.
      setSnapshot(null);
    },
    [client]
  );

  const exportBundle = useCallback(
    async (library: TokenLibrary) => {
      const archive = await client.exportBundle(library);
      // The quota was spent on the server, so the local copy is now stale by exactly one export.
      // Re-reading is a round trip; guessing would put the counter out of step the first time a
      // second tab exported.
      setSnapshot(await client.current());
      return archive;
    },
    [client]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      snapshot,
      loading,
      access,
      register,
      registerWithCode,
      login,
      logout,
      redeem,
      revokeSession,
      revokeOtherSessions,
      changePassword,
      changeEmail,
      deleteAccount,
      requestPasswordReset,
      completePasswordReset,
      exportBundle
    }),
    [
      snapshot,
      loading,
      access,
      register,
      registerWithCode,
      login,
      logout,
      redeem,
      revokeSession,
      revokeOtherSessions,
      changePassword,
      changeEmail,
      deleteAccount,
      requestPasswordReset,
      completePasswordReset,
      exportBundle
    ]
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
