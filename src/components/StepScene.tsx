import type { ReactNode } from 'react';
import type { StepId } from '../lib/uiState';

interface StepSceneProps {
  id: StepId;
  visible: boolean;
  children: ReactNode;
}

/**
 * One step, one screen: a full-height "scene" with its own tinted backdrop (parallax-driven by
 * App.tsx's scroll listener, which targets `.step-section__backdrop` directly rather than
 * through React state — a transform update on every scroll tick has no business going through
 * a re-render) and a reveal wrapper that fades the content in the first time it comes into view.
 */
export function StepScene({ id, visible, children }: StepSceneProps) {
  return (
    <section id={id} className={`step-section step-section--${id}${visible ? ' step-section--visible' : ''}`}>
      <div className="step-section__backdrop" aria-hidden="true" />
      <div className="step-section__reveal">{children}</div>
    </section>
  );
}
