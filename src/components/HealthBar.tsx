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

  return (
    <div className="health-bar" role="region" aria-label={copy.healthBar.label}>
      {errors > 0 ? (
        <button type="button" className="health-bar__pill health-bar__pill--danger" onClick={() => onJump('check')}>
          {copy.healthBar.errors.replace('{count}', String(errors))}
        </button>
      ) : null}
      {warnings > 0 ? (
        <button type="button" className="health-bar__pill health-bar__pill--warning" onClick={() => onJump('check')}>
          {copy.healthBar.warnings.replace('{count}', String(warnings))}
        </button>
      ) : null}
      {unsynced > 0 ? (
        <button type="button" className="health-bar__pill" onClick={() => onJump('system')}>
          {copy.healthBar.unsynced.replace('{count}', String(unsynced))}
        </button>
      ) : null}
      <button
        type="button"
        className={`health-bar__ready health-bar__ready--${ready ? 'success' : 'danger'}`}
        onClick={() => onJump(ready ? 'export' : 'check')}
      >
        {ready ? copy.healthBar.exportReady : copy.healthBar.exportBlocked.replace('{count}', String(errors))}
      </button>
    </div>
  );
}
