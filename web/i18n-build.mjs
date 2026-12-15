// Bouwhulp voor talen: één los bestand per taal en vooraf vertaalde websitepagina's.
import { extraHead, ORIGIN as SITE } from './seo.mjs';
export const ORIGIN = SITE;
export const COOKIE = 'allytact-lang';

// Engels staat op de hoofdmap, de andere talen in een eigen map.
export function languagePages(langs) {
  return Object.keys(langs).map(lang => [lang, lang === 'en' ? '' : lang + '/']);
}

const text = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const attr = s => text(s).replaceAll('"', '&quot;');

function lookup(dict, lang, key, vars = {}) {
  const s = dict[key];
  if (s == null) throw new Error('Vertaling ontbreekt: ' + lang + ' ' + key);
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] == null ? '' : String(vars[k]));
}
function varsOf(attrs) {
  const vars = {};
  for (const [, name, value] of attrs.matchAll(/data-i18n-([a-z-]+)="([^"]*)"/g)) {
    if (name !== 'attr' && name !== 'html') vars[name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  return vars;
}
function setAttr(tag, name, value) {
  const re = new RegExp('\\s' + name + '="[^"]*"');
  const pair = ' ' + name + '="' + attr(value) + '"';
  return re.test(tag) ? tag.replace(re, pair) : tag.replace(/\s*\/?>$/, m => pair + m);
}

// Vertaalt alle data-i18n-teksten en -attributen. Elk gemarkeerd element moet alleen tekst
// bevatten; anders stopt de bouw, zodat er nooit stilletjes Nederlands blijft staan.
export function translatePage(html, lang, folder, catalogs, langs, page = '', meta = {}) {
  const dict = catalogs[lang];
  const expected = (html.match(/\sdata-i18n="/g) || []).length;
  let done = 0;
  html = html.replace(/<html lang="[^"]*"/, '<html lang="' + lang + '"');
  html = html.replace(/<meta\b[^>]*\sdata-i18n="([^"]+)"[^>]*>/g, (tag, key) => {
    done++;
    return setAttr(tag, 'content', lookup(dict, lang, key, varsOf(tag)));
  });
  html = html.replace(/<(\w+)((?:\s[^>]*?)?\sdata-i18n="([^"]+)"[^>]*)>([^<]*)<\/\1>/g, (_, name, attrs, key) => {
    done++;
    return '<' + name + attrs + '>' + text(lookup(dict, lang, key, varsOf(attrs))) + '</' + name + '>';
  });
  if (done !== expected) throw new Error('Niet elk data-i18n-element bevat alleen tekst (' + done + '/' + expected + ').');
  html = html.replace(/<[a-z][^>]*\sdata-i18n-attr="([^"]+)"[^>]*>/g, (tag, list) => {
    for (const part of list.split(',')) {
      const [name, key] = part.split(':').map(s => s.trim());
      tag = setAttr(tag, name, lookup(dict, lang, key));
    }
    return tag;
  });
  if (folder) {
    html = html.replaceAll('class="brand" href="/"', 'class="brand" href="/' + folder + '"');
    html = html.replaceAll('href="/" data-i18n="action.backSite"', 'href="/' + folder + '" data-i18n="action.backSite"');
    html = html.replaceAll('href="/privacy/"', 'href="/' + folder + 'privacy/"');
  }
  const pathOf = code => typeof page === 'string' ? page : page[code] || '';
  const local = code => '/' + languagePages(langs).find(([c]) => c === code)[1] + pathOf(code);
  const links = languagePages(langs).map(([code]) =>
    '  <link rel="alternate" hreflang="' + code + '" href="' + ORIGIN + local(code) + '">').join('\n');
  const index = !/\bname="robots"/.test(html);
  html = html.replace('</head>', '  <link rel="canonical" href="' + ORIGIN + local(lang) + '">\n' + links +
    '\n  <link rel="alternate" hreflang="x-default" href="' + ORIGIN + local('en') + '">\n' +
    extraHead({ lang, folder, page: pathOf(lang), langs, catalogs, index, meta }) + '\n</head>');
  // Elke taaloptie verwijst naar dezelfde pagina in die taal.
  const picker = '<label class="lang-picker"><span class="vh">' + text(lookup(dict, lang, 'lang.label')) + '</span><select data-site-lang aria-label="' +
    attr(lookup(dict, lang, 'lang.label')) + '">' + Object.entries(langs).map(([code, name]) =>
    '<option value="' + code + '" data-href="' + attr(local(code)) + '"' + (code === lang ? ' selected' : '') + '>' + text(name) + '</option>').join('') + '</select></label>';
  return html.replace('<div class="account">', '<div class="account">' + picker);
}

// Vervangt public/locales-load.js in de bundel: elke taal wordt een los bestand dat de
// browser pas ophaalt als die taal gekozen is.
export function langPlugin(catalogs) {
  const ns = 'allytact-lang';
  return {
    name: ns,
    setup(build) {
      build.onResolve({ filter: /[\\/]locales-load\.js$|^\.\/locales-load\.js$/ }, () => ({ path: 'loader', namespace: ns }));
      build.onResolve({ filter: /^allytact-lang:/ }, args => ({ path: args.path.slice(ns.length + 1), namespace: ns }));
      build.onLoad({ filter: /.*/, namespace: ns }, ({ path }) => {
        if (path === 'loader') {
          const cases = Object.keys(catalogs).map(code => "case '" + code + "':return import('allytact-lang:" + code + "').then(m=>m.default);").join('');
          return { contents: 'export function loadCatalog(lang){switch(lang){' + cases + "default:return import('allytact-lang:en').then(m=>m.default);}}", loader: 'js' };
        }
        if (!Object.hasOwn(catalogs, path)) throw new Error('Onbekende taal ' + path);
        return { contents: 'export default ' + JSON.stringify(catalogs[path]) + ';', loader: 'js' };
      });
    }
  };
}
