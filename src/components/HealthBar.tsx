import type { AppCopy } from '../i18n';
import type { StepId } from '../lib/uiState';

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
        <button type="button" className="health-bar__pill health-bar__pill--danger" onClick={() => onJump('preview')}>
          {formatCount(errors, copy.healthBar.error, copy.healthBar.errors)}
        </button>
      ) : null}
      {warnings > 0 ? (
        <button type="button" className="health-bar__pill health-bar__pill--warning" onClick={() => onJump('preview')}>
          {formatCount(warnings, copy.healthBar.warning, copy.healthBar.warnings)}
        </button>
      ) : null}
      {unsynced > 0 ? (
        <button type="button" className="health-bar__pill" onClick={() => onJump('create')}>
          {formatCount(unsynced, copy.healthBar.unsyncedOne, copy.healthBar.unsynced)}
        </button>
      ) : null}
      <button
        type="button"
        className={`health-bar__ready health-bar__ready--${ready ? 'success' : 'danger'}`}
        onClick={() => onJump(ready ? 'download' : 'preview')}
      >
        {ready
          ? copy.healthBar.exportReady
          : formatCount(errors, copy.healthBar.exportBlockedOne, copy.healthBar.exportBlocked)}
      </button>
    </div>
  );
}
