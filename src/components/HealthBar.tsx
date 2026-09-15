import type { AppCopy } from '../i18n';
import type { StepId } from '../lib/uiState';

interface HealthBarProps {
  copy: AppCopy;
  errors: number;
  warnings: number;
  unsynced: number;
  onJump: (step: StepId) => void;
}

/**
 * A sticky strip so the health signal stays visible however far a designer has scrolled into
 * the system step — the one place the flow spends most of its time. Phase 1 only jumps to the
 * top-level step; landing on the specific failing check or input is Phase 3 (Spec Gate locate).
 */
export function HealthBar({ copy, errors, warnings, unsynced, onJump }: HealthBarProps) {
  const ready = errors === 0;

  return (
    <div className="health-bar" role="region" aria-label={copy.healthBar.label}>
      <button
        type="button"
        className={`health-bar__pill health-bar__pill--${ready ? 'success' : 'danger'}`}
        onClick={() => onJump('check')}
      >
        {copy.healthBar.errors.replace('{count}', String(errors))}
      </button>
      <button type="button" className="health-bar__pill health-bar__pill--warning" onClick={() => onJump('check')}>
        {copy.healthBar.warnings.replace('{count}', String(warnings))}
      </button>
      <button type="button" className="health-bar__pill" onClick={() => onJump('system')}>
        {copy.healthBar.unsynced.replace('{count}', String(unsynced))}
      </button>
      <button
        type="button"
        className={`health-bar__ready health-bar__ready--${ready ? 'success' : 'danger'}`}
        onClick={() => onJump('export')}
      >
        {ready ? copy.healthBar.exportReady : copy.healthBar.exportBlocked.replace('{count}', String(errors))}
      </button>
    </div>
  );
}
