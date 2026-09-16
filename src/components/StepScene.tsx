import type { ReactNode } from 'react';
import type { StepId } from '../lib/uiState';

interface StepSceneProps {
  id: StepId;
  active?: boolean;
  children: ReactNode;
}

/** A top-level workflow step. Visual treatment stays stable while the scroll spy tracks progress. */
export function StepScene({ id, active = false, children }: StepSceneProps) {
  return (
    <section
      id={id}
      className={`step-section step-section--${id}${active ? ' step-section--active' : ''}`}
      data-cinematic-scene
      data-active={active ? 'true' : 'false'}
    >
      <div className="step-section__backdrop" aria-hidden="true" />
      <div className="step-section__reveal">{children}</div>
    </section>
  );
}
