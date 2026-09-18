import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth/AuthProvider';
import { isExpiringSoon } from '../lib/auth/entitlement';
import type { AppCopy } from '../i18n';

const DISMISS_KEY = 'hertls.auth.expiryDismissed';

/** Today's date, so dismissing the banner quiets it until tomorrow rather than forever. */
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function readDismissed(): string | null {
  try {
    return window.localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export function ExpiryBanner({ copy }: { copy: AppCopy }) {
  const { snapshot, access } = useAuth();
  const [dismissed, setDismissed] = useState(() => readDismissed() === today());

  if (!snapshot || !access || !isExpiringSoon(access) || dismissed) return null;

  function dismiss(): void {
    try {
      window.localStorage.setItem(DISMISS_KEY, today());
    } catch {
      /* a browser that cannot remember the dismissal shows it again tomorrow, which is the intent anyway */
    }
    setDismissed(true);
  }

  return (
    <div className="expiry-banner" role="status">
      <span>
        {copy.auth.banner.expiring
          .replace('{plan}', access.plan ? copy.auth.plan[access.plan] : copy.auth.account.freeTitle)
          .replace('{n}', String(access.daysLeft))}
      </span>
      <Link to="/activate?from=renew">{copy.auth.banner.expiringCta}</Link>
      <button type="button" onClick={dismiss} aria-label={copy.auth.banner.dismiss}>
        ×
      </button>
    </div>
  );
}
