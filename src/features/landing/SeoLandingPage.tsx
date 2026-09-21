import type { AppCopy } from '../../i18n';
import { PublicNav } from '../../components/PublicNav';

export function SeoLandingPage({ copy }: { copy: AppCopy }) {
  return (
    <main className="seo-page" id="main-workspace" tabIndex={-1}>
      <div className="landing__backdrop" aria-hidden="true" />
      <PublicNav copy={copy} />

      <article className="seo-page__container">
        <section className="landing__seo" aria-labelledby="seo-page-title">
          <p className="landing__seo-eyebrow">{copy.landing.seo.eyebrow}</p>
          <h1 id="seo-page-title">{copy.landing.seo.lead}</h1>
          <p className="landing__seo-intro">{copy.landing.seo.description}</p>

          <div className="landing__seo-features">
            {copy.landing.seo.features.map((feature) => (
              <article className="landing__seo-card" key={feature.title}>
                <h2>{feature.title}</h2>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>

          <div className="landing__seo-workflow">
            <div>
              <h2>{copy.landing.seo.workflowTitle}</h2>
              <p>{copy.landing.seo.workflowDescription}</p>
            </div>
            <ol>
              {copy.landing.seo.workflow.map((step) => (
                <li key={step.title}>
                  <strong>{step.title}</strong>
                  <span>{step.description}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="landing__seo-faq" aria-labelledby="seo-faq-title">
            <h2 id="seo-faq-title">{copy.landing.seo.faqTitle}</h2>
            {copy.landing.seo.faq.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </article>
    </main>
  );
}
