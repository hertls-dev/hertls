import type { AppCopy } from '../i18n';
import type { StepId } from '../lib/uiState';

export type StepStatus = 'notStarted' | 'inProgress' | 'visited' | 'done';

export const STEP_ORDER: StepId[] = ['brand', 'system', 'check', 'export'];

/**
 * Only `check` has a real, scroll-independent completion signal — the Spec Gate result is true
 * or false regardless of where the page happens to be scrolled. The other three steps have no
 * such signal yet: promoting brand input into its own step (Phase 2) and wiring export back to
 * an actual export action (Phase 3+) are what would make "done" mean something real for them.
 * Until then they get `visited` for "scrolled past" rather than `done`, so the step bar never
 * claims more certainty than the data backs up.
 */
export function computeStepStatuses(current: StepId, errorCount: number): Record<StepId, StepStatus> {
  const currentIndex = STEP_ORDER.indexOf(current);
  const statuses = {} as Record<StepId, StepStatus>;

  STEP_ORDER.forEach((id, index) => {
    if (id === 'check') {
      statuses[id] = errorCount === 0 ? 'done' : 'inProgress';
      return;
    }
    if (index === currentIndex) statuses[id] = 'inProgress';
    else if (index < currentIndex) statuses[id] = 'visited';
    else statuses[id] = 'notStarted';
  });

  return statuses;
}

interface StepBarProps {
  copy: AppCopy;
  current: StepId;
  statuses: Record<StepId, StepStatus>;
  onSelect: (step: StepId) => void;
}

export function StepBar({ copy, current, statuses, onSelect }: StepBarProps) {
  return (
    <nav className="step-bar" aria-label={copy.stepBar.label}>
      {STEP_ORDER.map((id, index) => {
        const status = statuses[id];
        return (
          <button
            key={id}
            type="button"
            className={`step-bar__item step-bar__item--${status}${id === current ? ' step-bar__item--current' : ''}`}
            aria-current={id === current ? 'step' : undefined}
            onClick={() => onSelect(id)}
          >
            <span className="step-bar__index">{index + 1}</span>
            <span className="step-bar__label">{copy.sidebar.nav[id]}</span>
            <span className="step-bar__status">{copy.stepBar.status[status]}</span>
          </button>
        );
      })}
    </nav>
  );
}
