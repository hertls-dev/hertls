import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { toast } from 'sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '../lib/auth/AuthProvider';
import type { AppCopy } from '../i18n';

/**
 * The header's account corner. Signed out it is a link, not a menu: there is exactly one thing
 * to do and wrapping it in a dropdown would hide it behind a click.
 */
export function AccountMenu({ copy }: { copy: AppCopy }) {
  const { snapshot, access, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  if (!snapshot) {
    return (
      <Link className="account-menu__signin" to="/login">
        {copy.auth.nav.signIn}
      </Link>
    );
  }

  // A dot rather than a number or a colour name: it says "there is something about your account"
  // without pricing the product in the header.
  const flagged = access?.state === 'read_only';

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    try {
      await logout();
      // A full navigation clears any protected page state and makes the next auth check the
      // source of truth. This matters most for an operator leaving /admin with a stale batch open.
      window.location.assign('/');
    } catch {
      setSigningOut(false);
      toast.error(copy.auth.nav.signOutError);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="account-menu__trigger" aria-label={copy.auth.nav.menu}>
        <span className="account-menu__avatar" aria-hidden="true">
          {snapshot.account.username.slice(0, 1).toUpperCase()}
        </span>
        {flagged ? <span className="account-menu__flag" aria-hidden="true" /> : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => navigate('/account')}>{copy.auth.nav.account}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/billing')}>{copy.auth.nav.buyCard}</DropdownMenuItem>
        {/* Only the operator sees it. The server refuses everyone else regardless; this keeps the
            entrance out of the way of people it would only fail for. */}
        {snapshot.account.role === 'admin' ? (
          <DropdownMenuItem onSelect={() => navigate('/admin')}>{copy.auth.admin.navEntry}</DropdownMenuItem>
        ) : null}
        <DropdownMenuItem disabled={signingOut} onSelect={() => void handleSignOut()}>
          {signingOut ? copy.auth.shared.working : copy.auth.nav.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
