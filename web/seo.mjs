import { plan } from '../cloud/plan.mjs';

export const ORIGIN = 'https://www.allytact.com';
export const OG_IMAGE = ORIGIN + '/assets/citadel.webp';
// Deelafbeelding per taal (1200 × 630), met de kop in die taal.
export const ogImage = lang => ORIGIN + '/assets/og/og-' + lang + '.png';
export const OG_LOCALES = { nl: 'nl_NL', en: 'en_GB', de: 'de_DE', it: 'it_IT', es: 'es_ES' };

const attr = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export function pageUrl(folder = '', page = '') {
  return ORIGIN + '/' + folder + page;
}

export function jsonLd(lang, langs, extra = []) {
  const offer = (plan.cents / 100).toFixed(2);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ORIGIN + '/#organization',
        name: 'Allytact',
        url: ORIGIN + '/',
        logo: ORIGIN + '/assets/crest.svg',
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
        '@type': 'SoftwareApplication',
        '@id': ORIGIN + '/#app',
        name: 'Allytact',
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        url: ORIGIN + '/',
        offers: {
          '@type': 'Offer',
          price: offer,
          priceCurrency: plan.currency.toUpperCase(),
          priceSpecification: { '@type': 'UnitPriceSpecification', price: offer, priceCurrency: 'EUR', billingDuration: 'P1M' }
        }
      },
      ...extra
    ]
  };
}

export function extraHead({ lang, folder, page, langs, catalogs, index = true, meta = {} }) {
  const dict = catalogs[lang];
  const url = pageUrl(folder, page);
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
    '<meta name="twitter:title" content="' + attr(meta.title || dict[page.startsWith('privacy') ? 'privacy.title' : 'site.ogTitle']) + '">',
    '<meta name="twitter:description" content="' + attr(meta.description || (page.startsWith('privacy') ? dict['privacy.description']
      : dict['site.description'].replace('{days}', String(plan.trialDays)))) + '">',
    '<meta name="twitter:image" content="' + ogImage(lang) + '">',
    '<link rel="apple-touch-icon" href="/assets/icon-180.png">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<script type="application/ld+json">' + JSON.stringify(jsonLd(lang, langs, meta.ld || [])).replaceAll('<', '\\u003c') + '</script>'
  ].filter(Boolean);
  return tags.map(tag => '  ' + tag).join('\n');
}

export function robotsTxt() {
  return [
    'User-Agent: *',
    'Allow: /',
    'Disallow: /account',
    'Disallow: /account/',
    'Disallow: /app',
    'Disallow: /app/',
    'Disallow: /demo',
    'Disallow: /demo/',
    'Disallow: /api/',
    '',
    'User-Agent: OAI-SearchBot',
    'Allow: /',
    'Disallow: /account',
    'Disallow: /account/',
    'Disallow: /app',
    'Disallow: /app/',
    'Disallow: /demo',
    'Disallow: /demo/',
    'Disallow: /api/',
    '',
    'Sitemap: ' + ORIGIN + '/sitemap.xml',
    ''
  ].join('\n');
}

export function sitemapXml(langs, pages = ['', 'privacy/'], lastmod = new Date().toISOString().slice(0, 10)) {
  const rows = languagePages(langs);
  const pathOf = (page, code) => typeof page === 'string' ? page : page[code] || '';
  const alts = page => rows.map(([code, dir]) =>
    '    <xhtml:link rel="alternate" hreflang="' + code + '" href="' + pageUrl(dir, pathOf(page, code)) + '"/>').join('\n') +
    '\n    <xhtml:link rel="alternate" hreflang="x-default" href="' + pageUrl('', pathOf(page, 'en')) + '"/>';
  const urls = pages.flatMap(page => rows.map(([code, dir]) => {
    const own = pathOf(page, code);
    const loc = pageUrl(dir, own);
    const freq = own ? 'monthly' : 'weekly';
    return '  <url>\n    <loc>' + loc + '</loc>\n    <lastmod>' + lastmod + '</lastmod>\n    <changefreq>' + freq + '</changefreq>\n' + alts(page) + '\n  </url>';
  }));
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('\n') + '\n</urlset>\n';
}

function languagePages(langs) {
  return Object.keys(langs).map(lang => [lang, lang === 'en' ? '' : lang + '/']);
}
