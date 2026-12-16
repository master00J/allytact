import { plan } from '../cloud/plan.mjs';

export const ORIGIN = 'https://www.allytact.com';
// Deelafbeelding per taal (1200 × 630), met de kop in die taal.
export const ogImage = lang => ORIGIN + '/assets/og/og-' + lang + '.png';
export const OG_LOCALES = { nl: 'nl_NL', en: 'en_GB', de: 'de_DE', it: 'it_IT', es: 'es_ES' };

const attr = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export function pageUrl(folder = '', page = '') {
  return ORIGIN + '/' + folder + page;
}

function jsonLd({ lang, langs, url, page, title, description, extra }) {
  const offer = (plan.cents / 100).toFixed(2);
  const currency = plan.currency.toUpperCase();
  const privacy = page === 'privacy/';
  const topic = page && !privacy;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ORIGIN + '/#organization',
        name: 'Allytact',
        url: ORIGIN + '/',
        logo: ORIGIN + '/assets/icon-512.png',
        email: 'info@allytact.com',
        areaServed: 'Worldwide'
      },
      {
        '@type': 'WebSite',
        '@id': ORIGIN + '/#website',
        name: 'Allytact',
        url: ORIGIN + '/',
        publisher: { '@id': ORIGIN + '/#organization' },
        inLanguage: Object.keys(langs)
      },
      {
        '@type': 'WebPage',
        '@id': url + '#webpage',
        url, name: title, description, inLanguage: lang,
        isPartOf: { '@id': ORIGIN + '/#website' },
        ...(!privacy && { about: { '@id': ORIGIN + '/#app' } }),
        ...(topic && { breadcrumb: { '@id': url + '#breadcrumb' } }),
        ...(!page && { mainEntity: { '@id': ORIGIN + '/#app' } })
      },
      ...(privacy ? [] : [{
        '@type': 'SoftwareApplication',
        '@id': ORIGIN + '/#app',
        name: 'Allytact',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        url: ORIGIN + '/',
        publisher: { '@id': ORIGIN + '/#organization' },
        image: ogImage(lang),
        inLanguage: Object.keys(langs),
        offers: {
          '@type': 'Offer',
          price: offer,
          priceCurrency: currency,
          priceSpecification: { '@type': 'UnitPriceSpecification', price: offer, priceCurrency: currency, billingDuration: 'P1M', valueAddedTaxIncluded: true }
        }
      }]),
      ...extra
    ]
  };
}

export function extraHead({ lang, folder, page, langs, catalogs, index = true, meta = {} }) {
  const dict = catalogs[lang];
  const url = pageUrl(folder, page);
  const prefix = page === 'privacy/' ? 'privacy' : 'site';
  const title = meta.title || dict[prefix + '.title'];
  const description = meta.description || dict[prefix + '.description'].replace('{days}', String(plan.trialDays));
  const graph = jsonLd({ lang, langs, url, page, title, description, extra: meta.ld || [] });
  const locales = Object.entries(OG_LOCALES);
  const tags = [
    '<meta name="robots" content="' + (index ? 'index, follow' : 'noindex') + '">',
    index ? '<meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1">' : '',
    '<meta name="author" content="Allytact">',
    '<meta name="publisher" content="Allytact">',
    dict['site.keywords'] ? '<meta name="keywords" content="' + attr(dict['site.keywords']) + '">' : '',
    '<meta property="og:url" content="' + attr(url) + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Allytact">',
    '<meta property="og:locale" content="' + OG_LOCALES[lang] + '">',
    ...locales.filter(([code]) => code !== lang).map(([, locale]) =>
      '<meta property="og:locale:alternate" content="' + locale + '">'),
    '<meta property="og:image" content="' + ogImage(lang) + '">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:type" content="image/png">',
    dict['site.ogImageAlt'] ? '<meta property="og:image:alt" content="' + attr(dict['site.ogImageAlt']) + '">' : '',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + attr(page ? title : dict['site.ogTitle']) + '">',
    '<meta name="twitter:description" content="' + attr(description) + '">',
    '<meta name="twitter:image" content="' + ogImage(lang) + '">',
    '<meta name="twitter:image:alt" content="' + attr(dict['site.ogImageAlt']) + '">',
    '<link rel="apple-touch-icon" href="/assets/icon-180.png">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<script type="application/ld+json">' + JSON.stringify(graph).replaceAll('<', '\\u003c') + '</script>'
  ].filter(Boolean);
  return tags.map(tag => '  ' + tag).join('\n');
}

export function robotsTxt() {
  // Laat crawlers de noindex van /app/, /demo/ en /account/ lezen.
  return [
    'User-Agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    'Sitemap: ' + ORIGIN + '/sitemap.xml',
    ''
  ].join('\n');
}

// Geen lastmod op basis van de bouwdatum: een app-deploy verandert de gidsen niet.
export function sitemapXml(langs, pages = ['', 'privacy/']) {
  const rows = languagePages(langs);
  const pathOf = (page, code) => typeof page === 'string' ? page : page[code] || '';
  const alts = page => rows.map(([code, dir]) =>
    '    <xhtml:link rel="alternate" hreflang="' + code + '" href="' + pageUrl(dir, pathOf(page, code)) + '"/>').join('\n') +
    '\n    <xhtml:link rel="alternate" hreflang="x-default" href="' + pageUrl('', pathOf(page, 'en')) + '"/>';
  const urls = pages.flatMap(page => rows.map(([code, dir]) => {
    const own = pathOf(page, code);
    const loc = pageUrl(dir, own);
    return '  <url>\n    <loc>' + loc + '</loc>\n' + alts(page) + '\n  </url>';
  }));
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('\n') + '\n</urlset>\n';
}

export function languagePages(langs) {
  return Object.keys(langs).map(lang => [lang, lang === 'en' ? '' : lang + '/']);
}
