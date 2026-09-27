import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { FREE_EXPORT_QUOTA } from '../../lib/auth/types';
import { isExpiringSoon, type Access } from '../../lib/auth/entitlement';
import type { AppCopy, Language } from '../../i18n';

function formatDate(iso: string, language: Language): string {
  return new Date(iso).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

/**
 * The first thing on the account page, because it is what almost everyone came to read. Its five
 * shapes are the five things the account can be — and two of them are deliberately quiet: a
 * lifetime holder is sold nothing, and an entitlement with months left does not shout.
 */
export function EntitlementCard({ access, copy, language }: { access: Access; copy: AppCopy; language: Language }) {
  const navigate = useNavigate();
  const warning = isExpiringSoon(access) || access.state === 'read_only';

  if (access.state === 'paid_lifetime') {
    return (
      <section className="entitlement entitlement--lifetime" aria-labelledby="entitlement-title">
        <h2 id="entitlement-title">{copy.auth.account.lifetimeTitle}</h2>
        <p>{copy.auth.account.lifetimeDescription}</p>
      </section>
    );
  }

  if (access.state === 'paid_active') {
    const soon = isExpiringSoon(access);
    return (
      <section className={`entitlement${soon ? ' entitlement--warning' : ''}`} aria-labelledby="entitlement-title">
        <h2 id="entitlement-title">
          {access.plan ? copy.auth.plan[access.plan] : copy.auth.account.freeTitle}
          {soon ? <span className="entitlement__soon">{copy.auth.account.expiringTitle.replace('{n}', String(access.daysLeft))}</span> : null}
        </h2>
        <p>
          {copy.auth.account.paidUntil.replace('{date}', formatDate(access.expiresAt!, language))}
          {' · '}
          {copy.auth.account.paidDaysLeft.replace('{n}', String(access.daysLeft))}
        </p>
        <div className="entitlement__actions">
          <Button variant={soon ? 'default' : 'secondary'} onClick={() => navigate('/billing')}>
            {copy.auth.account.renew}
          </Button>
          <Button variant="ghost" onClick={() => navigate('/activate?from=renew')}>
            {copy.auth.account.activateCta}
          </Button>
        </div>
      </section>
    );
  }

  if (access.state === 'free_active') {
    return (
      <section className="entitlement" aria-labelledby="entitlement-title">
        <h2 id="entitlement-title">{copy.auth.account.freeTitle}</h2>
        <p className="entitlement__quota">
          {/* The dots make "2 of 3" legible without reading, which is the point of a quota you
              want people to notice before it runs out rather than after. */}
          <span className="entitlement__dots" aria-hidden="true">
            {Array.from({ length: FREE_EXPORT_QUOTA }, (_, index) => (
              <i key={index} className={index < (access.freeExportsLeft ?? 0) ? 'is-left' : 'is-spent'} />
            ))}
          </span>
          {copy.auth.account.freeRemaining.replace('{n}', String(access.freeExportsLeft))}
        </p>
        <div className="entitlement__actions">
          <Button onClick={() => navigate('/billing')}>{copy.auth.account.buyCard}</Button>
          <Button variant="secondary" onClick={() => navigate('/activate')}>
            {copy.auth.account.activateCta}
          </Button>
        </div>
      </section>
    );
  }

  // A spent trial and a lapsed subscription have the same permissions and opposite messages.
  const exhausted = access.reason === 'freeExhausted';
  return (
    <section className={`entitlement${warning ? ' entitlement--warning' : ''}`} aria-labelledby="entitlement-title">
      <h2 id="entitlement-title">
        {exhausted
          ? copy.auth.account.exhaustedTitle
          : /* The tier survives the lapse, so the renewal can name what they used to hold — a
               monthly customer and an annual one are not being asked for the same thing. */
            access.plan
            ? copy.auth.account.expiredTitle
                .replace('{plan}', copy.auth.plan[access.plan])
                .replace('{date}', formatDate(access.expiresAt!, language))
            : copy.auth.account.expiredPlanless.replace('{date}', formatDate(access.expiresAt!, language))}
      </h2>
      <p>{exhausted ? copy.auth.account.exhaustedDescription : copy.auth.account.expiredDescription}</p>
      <div className="entitlement__actions">
        <Button onClick={() => navigate('/billing')}>{exhausted ? copy.auth.account.buyCard : copy.auth.account.renew}</Button>
        <Button variant="secondary" onClick={() => navigate(exhausted ? '/activate' : '/activate?from=renew')}>
          {copy.auth.account.activateCta}
        </Button>
      </div>
    </section>
  );
}
