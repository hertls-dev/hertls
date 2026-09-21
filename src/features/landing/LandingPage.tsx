import { Link } from 'react-router-dom';
import type { AppCopy } from '../../i18n';
import { PublicNav } from '../../components/PublicNav';

/**
 * The front door. Until now "/" dropped a first-time visitor straight into the workspace, with
 * the two ways in — build a system from a brand colour, or bring one back from Figma — stacked
 * inside the same Create step. They are different intentions, so they are now different pages,
 * and this screen is the one place that asks which one you are here for.
 */
export function LandingPage({ copy }: { copy: AppCopy }) {
  return (
    <main className="landing" id="main-workspace" tabIndex={-1}>
      {/* Two soft glows and a diagonal rule pattern, drawn in CSS rather than shipped as three
          full-bleed SVGs: at 1920×1080 the exported masks cost more than the effect. */}
      <div className="landing__backdrop motion" data-motion="fade" aria-hidden="true" />

      <PublicNav copy={copy} />

      <div className="landing__container">
        <div className="landing__text">
          <div className="landing__heading-stage">
            <h1 className="landing__heading motion-group" data-motion-group="blur">
              <span className="landing__heading-line">
                <span>{copy.landing.headingLead} </span>
                <span className="landing__heading-accent">{copy.landing.headingAccent}</span>
              </span>
              <span className="landing__heading-line">{copy.landing.headingTrail}</span>
            </h1>
            <span className="landing__select-box" aria-hidden="true">
              <span className="landing__select-handle landing__select-handle--tl" />
              <span className="landing__select-handle landing__select-handle--tr" />
              <span className="landing__select-handle landing__select-handle--br" />
              <span className="landing__select-handle landing__select-handle--bl" />
            </span>
            <span className="landing__select-cursor" aria-hidden="true">
              <svg className="landing__select-cursor-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 30" fill="none">
                <path d="M5.383 30L0 4L23 18L11.745 20.5L5.383 30Z" />
              </svg>
              <span className="landing__select-label">Hertls</span>
            </span>
          </div>
          <p className="landing__subtext motion" data-motion="slide-up">
            {copy.landing.description}
          </p>
        </div>

        <nav className="landing__actions motion-group" data-motion-group="slide-up" aria-label={copy.landing.navLabel}>
          <Link className="landing__action landing__action--secondary" to="/import">
            {copy.landing.import}
            <span className="sr-only"> — {copy.landing.importHint}</span>
          </Link>
          <Link className="landing__action landing__action--primary" to="/create?step=create">
            <span>{copy.landing.create}</span>
            <svg
              aria-hidden="true"
              className="landing__action-arrow"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 74 74"
              height="34"
              width="34"
            >
              <circle strokeWidth="3" stroke="currentColor" r="35.5" cy="37" cx="37" />
              <path
                fill="currentColor"
                d="M25 35.5C24.1716 35.5 23.5 36.1716 23.5 37C23.5 37.8284 24.1716 38.5 25 38.5V35.5ZM49.0607 38.0607C49.6464 37.4749 49.6464 36.5251 49.0607 35.9393L39.5147 26.3934C38.9289 25.8076 37.9792 25.8076 37.3934 26.3934C36.8076 26.9792 36.8076 27.9289 37.3934 28.5147L45.8787 37L37.3934 45.4853C36.8076 46.0711 36.8076 47.0208 37.3934 47.6066C37.9792 48.1924 38.9289 48.1924 39.5147 47.6066L49.0607 38.0607ZM25 38.5L48 38.5V35.5L25 35.5V38.5Z"
              />
            </svg>
            <span className="sr-only"> — {copy.landing.createHint}</span>
          </Link>
        </nav>

      </div>
    </main>
  );
}
