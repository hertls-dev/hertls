import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import type { AppCopy } from '../i18n';

interface SeoProps {
  copy: AppCopy;
}

function setMeta(selector: string, content: string): void {
  const element = document.head.querySelector<HTMLMetaElement>(selector);
  if (element) element.content = content;
}

function setLink(selector: string, href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>(selector);
  if (!element) {
    element = document.createElement('link');
    element.rel = 'canonical';
    document.head.appendChild(element);
  }
  element.href = href;
}

function siteUrl(): URL {
  const configured = import.meta.env.VITE_SITE_URL?.trim();
  return new URL(configured || window.location.origin);
}

export function Seo({ copy }: SeoProps) {
  const location = useLocation();

  useEffect(() => {
    const isHome = location.pathname === '/';
    const isSeoPage = location.pathname === '/design-system';
    const indexable = isHome || isSeoPage;
    const title = isHome ? copy.landing.seo.title : isSeoPage ? copy.landing.seo.pageTitle : copy.landing.seo.noIndexTitle;
    const description = isHome
      ? copy.landing.seo.description
      : isSeoPage
        ? copy.landing.seo.pageDescription
        : copy.landing.seo.noIndexDescription;
    const baseUrl = siteUrl();
    const canonical = new URL(isHome || isSeoPage ? location.pathname : location.pathname, baseUrl).toString();

    document.title = title;
    document.documentElement.lang = copy.landing.seo.locale;
    setMeta('meta[name="description"]', description);
    setMeta('meta[name="robots"]', indexable ? 'index, follow' : 'noindex, nofollow');
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:url"]', canonical);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);
    setLink('link[rel="canonical"]', canonical);

    const existing = document.getElementById('hertls-structured-data');
    if (existing) existing.remove();
    if (!indexable) return;

    const url = baseUrl.toString().replace(/\/$/, '');
    const structuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': `${url}/#organization`,
          name: 'Hertls',
          url,
          logo: `${url}/hertls-logo.svg`,
          description: copy.landing.seo.description
        },
        {
          '@type': 'SoftwareApplication',
          '@id': `${url}/#application`,
          name: 'Hertls',
          url,
          applicationCategory: 'DesignApplication',
          applicationSubCategory: 'Figma design system token studio',
          operatingSystem: 'Web browser',
          isAccessibleForFree: true,
          publisher: { '@id': `${url}/#organization` },
          featureList: copy.landing.seo.features.map((feature) => feature.title)
        },
        {
          '@type': 'WebSite',
          '@id': `${url}/#website`,
          name: 'Hertls',
          url,
          inLanguage: copy.landing.seo.locale,
          publisher: { '@id': `${url}/#organization` }
        },
        ...(isSeoPage
          ? [
              {
          '@type': 'HowTo',
          name: copy.landing.seo.workflowTitle,
          description: copy.landing.seo.workflowDescription,
          totalTime: 'PT5M',
          step: copy.landing.seo.workflow.map((step) => ({
            '@type': 'HowToStep',
            name: step.title,
            text: step.description
          }))
              },
              {
          '@type': 'FAQPage',
          mainEntity: copy.landing.seo.faq.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer }
          }))
              }
            ]
          : [])
      ]
    };

    const script = document.createElement('script');
    script.id = 'hertls-structured-data';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(structuredData);
    document.head.appendChild(script);
  }, [copy, location.pathname]);

  return null;
}
