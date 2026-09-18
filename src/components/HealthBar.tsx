import type { AppCopy } from '../i18n';
import type { StepId } from '../lib/uiState';
import { Button } from '@/components/ui/button';

interface HealthBarProps {
  copy: AppCopy;
  errors: number;
  warnings: number;
  unsynced: number;
  onJump: (step: StepId) => void;
}

/** Keeps only actionable health signals visible; zero-count states stay out of the way. */
export function HealthBar({ copy, errors, warnings, unsynced, onJump }: HealthBarProps) {
  const ready = errors === 0;
  const formatCount = (count: number, singular: string, plural: string) =>
    (count === 1 ? singular : plural).replace('{count}', String(count));

  return (
    <div className="health-bar" role="region" aria-label={copy.healthBar.label}>
      {errors > 0 ? (
        <Button type="button" size="sm" variant="destructive" className="rounded-full" onClick={() => onJump('preview')}>
          {formatCount(errors, copy.healthBar.error, copy.healthBar.errors)}
        </Button>
      ) : null}
      {warnings > 0 ? (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="rounded-full bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-fg)] hover:bg-[var(--color-status-warning-bg)]"
          onClick={() => onJump('preview')}
        >
          {formatCount(warnings, copy.healthBar.warning, copy.healthBar.warnings)}
        </Button>
      ) : null}
      {unsynced > 0 ? (
        <Button type="button" size="sm" variant="secondary" className="rounded-full" onClick={() => onJump('create')}>
          {formatCount(unsynced, copy.healthBar.unsyncedOne, copy.healthBar.unsynced)}
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant={ready ? 'secondary' : 'destructive'}
        className={ready ? 'rounded-full bg-[var(--color-status-success-bg)] text-[var(--color-status-success-fg)] hover:bg-[var(--color-status-success-bg)]' : 'rounded-full'}
        onClick={() => onJump(ready ? 'download' : 'preview')}
      >
        {ready
          ? copy.healthBar.exportReady
          : formatCount(errors, copy.healthBar.exportBlockedOne, copy.healthBar.exportBlocked)}
      </Button>
    </div>
  );
}
