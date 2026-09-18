import { Tabs as TabsPrimitive } from 'radix-ui';
import type { AppCopy } from '../i18n';
import type { StepId } from '../lib/uiState';

export type StepStatus = 'notStarted' | 'inProgress' | 'visited' | 'done';

export const STEP_ORDER: StepId[] = ['create', 'preview', 'download'];

export function computeStepStatuses(current: StepId): Record<StepId, StepStatus> {
  const currentIndex = STEP_ORDER.indexOf(current);
  const statuses = {} as Record<StepId, StepStatus>;

  STEP_ORDER.forEach((id, index) => {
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

// Built on the raw Radix Tabs primitive rather than the shadcn Tabs wrapper in
// src/components/ui/tabs.tsx: that wrapper's own utility classes (token-driven per
// src/index.css) would fight this component's much richer, pre-existing per-status look
// (notStarted/inProgress/visited/done colors, index badge, status dot) property-by-property,
// since a utility class always beats a legacy CSS rule for the same property regardless of
// specificity. Going straight to the primitive gets the real ARIA tablist/tab roles and
// keyboard arrow navigation the user asked for, without that fight — .step-bar/.step-bar__item*
// in src/styles keep drawing the look exactly as before.
export function StepBar({ copy, current, statuses, onSelect }: StepBarProps) {
  return (
    <TabsPrimitive.Root value={current} onValueChange={(value) => onSelect(value as StepId)}>
      <TabsPrimitive.List className="step-bar" aria-label={copy.stepBar.label}>
        {STEP_ORDER.map((id, index) => {
          const status = statuses[id];
          return (
            <TabsPrimitive.Trigger
              key={id}
              value={id}
              className={`step-bar__item step-bar__item--${status}${id === current ? ' step-bar__item--current' : ''}`}
              aria-label={`${index + 1}. ${copy.sidebar.nav[id]} - ${copy.stepBar.status[status]}`}
            >
              <span className="step-bar__index">{index + 1}</span>
              <span className="step-bar__label">{copy.sidebar.nav[id]}</span>
              <span className="step-bar__dot" aria-hidden="true" />
              <span className="sr-only">{copy.stepBar.status[status]}</span>
            </TabsPrimitive.Trigger>
          );
        })}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}
