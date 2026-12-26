import { build } from 'esbuild';
import { mkdir, readFile, writeFile, cp, copyFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { icons } from 'lucide';
import { plan, price } from '../cloud/plan.mjs';
import { unitArtSVG, unitArtId, ART_TRIBES } from '../public/unit-art.js';
import { villageIcon } from '../public/mapart.js';
import { MAP_TRIBES } from '../public/mapview.js';
import { catalogs } from '../public/locales.js';
import { LANGS } from '../public/i18n.js';
import { languagePages, translatePage, langPlugin } from './i18n-build.mjs';
import { robotsTxt, sitemapXml, ORIGIN } from './seo.mjs';
import { TOPICS, TOPIC_TEXT, TOPIC_ORDER } from './topics.mjs';
import { TRIBES, PLAYABLE } from '../public/calc.js';
import { slash, discordName } from '../public/discord-options.js';

const read = file => readFile(file, 'utf8');
const dest = 'dist/';
await mkdir(dest, {recursive:true});
await cp('web/assets', dest+'assets', {recursive:true});
// Eigen eenheidsportretten als losse bestanden, voor de website en latere exports.
await mkdir(dest+'assets/units',{recursive:true});
for (const tribe of [...ART_TRIBES,0]) {
  for (const slot of [...Array(10).keys(),'hero']) await writeFile(dest+'assets/units/'+unitArtId(tribe,slot)+'.svg',unitArtSVG(tribe,slot,96));
}
const SHOWCASE = [[1,0],[1,5],[2,2],[3,0],[3,3],[6,2],[6,5],[7,5],[8,0],[8,3],[9,2],[9,5]];
const army = lang => '<div class="roster" role="list">'+SHOWCASE.map(([tribe,slot]) => {
  const name = catalogs[lang]['unit.'+tribe+'.'+slot], tribeName = catalogs[lang]['tribe.'+tribe];
  const alt = String(name).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  return '<figure role="listitem"><img src="/assets/units/'+unitArtId(tribe,slot)+'.svg" width="96" height="96" loading="lazy" alt="'+alt+'"><figcaption><b>'+name+'</b><span>'+tribeName+'</span></figcaption></figure>';
}).join('')+'</div>';
for (const [family, file, name] of [
  ['inter','latin-wght','inter'], ['source-serif-4','latin-standard','serif']
]) {
  const dir = 'node_modules/@fontsource-variable/'+family;
  await copyFile(dir+'/files/'+family+'-'+file+'-normal.woff2', dest+'assets/'+name+'.woff2');
  await copyFile(dir+'/LICENSE', dest+'assets/'+name+'-license.txt');
}
await copyFile('node_modules/lucide/LICENSE',dest+'assets/lucide-license.txt');

// Rekenhulp op de website: volken en eenheden met hun snelheid, in de taal van de pagina.
const unitsData = lang => JSON.stringify(Object.fromEntries(PLAYABLE.map(tribe => [tribe, {
  name: catalogs[lang]['tribe.' + tribe],
  units: TRIBES[tribe].units.map(([, speed], i) => [catalogs[lang]['unit.' + tribe + '.' + i], speed])
}])));
// Voorbeeld van een Discord-commando zoals een lid het in die taal ziet.
const helpCommand = lang => slash(lang, 'hulp') + ' ' + discordName(lang, 'code') + ':d1 ' + discordName(lang, 'dorp') + ':12|4';
// Tekst uit web/topics.mjs komt als platte tekst binnen: altijd ontsnappen.
const esc = v => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const homeOf = folder => '/' + folder;
const topicHref = (id, lang) => homeOf(languagePages(LANGS).find(([l]) => l === lang)[1]) + TOPICS[id].slug[lang];
const days = text => String(text).replaceAll('{days}', plan.trialDays);
// Promovideo uit video/: Nederlands voor de Nederlandse site, Engels voor de andere talen.
const filmLang = lang => lang === 'nl' ? 'nl' : 'en';
const filmSrc = lang => '/assets/video/allytact-' + filmLang(lang) + '.mp4';
const filmPoster = lang => '/assets/video/allytact-' + filmLang(lang) + '.jpg';
const filmLd = lang => ({ '@type': 'VideoObject', '@id': ORIGIN + filmSrc(lang) + '#video', name: catalogs[lang]['land.film.title'], description: catalogs[lang]['land.film.lead'],
  thumbnailUrl: ORIGIN + filmPoster(lang), contentUrl: ORIGIN + filmSrc(lang), uploadDate: '2026-12-15', duration: 'PT1M18S', inLanguage: filmLang(lang) });
// Kaarten naar de onderwerppagina's: op de hoofdpagina (gidsen) en onderaan elke onderwerppagina.
const topicCards = (lang, skip) => TOPIC_ORDER.filter(id => id !== skip).map(id =>
  '<a href="' + topicHref(id, lang) + '" class="reveal">{{' + TOPICS[id].icon + '}}<h3><span>' + esc(TOPICS[id].short[lang]) + '</span> {{ArrowUpRight}}</h3><p>' + esc(days(TOPIC_TEXT[id][lang].description)) + '</p></a>').join('');
const guides = lang => '<section class="wrap block guides" id="gidsen"><h2 class="center">' + esc(catalogs[lang]['topic.guides']) + '</h2>' +
  '<p class="sub center">' + esc(catalogs[lang]['topic.guidesLead']) + '</p><div class="features">' + topicCards(lang) + '</div></section>';
const topicLinks = lang => '<nav class="wrap foot-topics" aria-label="' + esc(catalogs[lang]['topic.guides']) + '"><b>' + esc(catalogs[lang]['topic.guides']) + '</b>' +
  TOPIC_ORDER.map(id => '<a href="' + topicHref(id, lang) + '">' + esc(TOPICS[id].short[lang]) + '</a>').join('') + '</nav>';
function template(html, lang='nl', ctx={}) {
  return html.replace(/{{(\w+)}}/g, (_, key) => {
    if (Object.hasOwn(ctx, key)) return template(String(ctx[key]), lang, ctx);
    if (key === 'home') return '';
    if (key === 'guides') return template(guides(lang), lang, ctx);
    if (key === 'topicLinks') return topicLinks(lang);
    if (key === 'filmSrc') return filmSrc(lang);
    if (key === 'filmPoster') return filmPoster(lang);
    if (key === 'filmNote') return filmLang(lang) === lang ? '' : '<p class="film-note center">' + esc(catalogs[lang]['land.film.note']) + '</p>';
    if (key === 'price') return price;
    if (key === 'days') return plan.trialDays;
    if (key === 'cents') return plan.cents;
    if (key === 'army') return army(lang);
    if (key === 'units') return unitsData(lang);
    if (key === 'cmdHulp') return helpCommand(lang);
    // Gedeelde blokken uit web/parts, zoals de voorbeeldschermen en de rekenhulp.
    if (key.startsWith('part_')) return template(readFileSync('web/parts/' + key.slice(5).replaceAll('_', '-') + '.html', 'utf8'), lang, ctx);
    const unit = /^u_(\d+)_(\d+)$/.exec(key);
    if (unit) return catalogs[lang]['unit.' + unit[1] + '.' + unit[2]];
    const elements = icons[key].map(([tag, attrs]) => {
      const props = Object.entries(attrs).map(([k,v])=> k+'="'+v+'"').join(' ');
      return '<'+tag+' '+props+'/>';
    });
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+elements.join('')+'</svg>';
  });
}
async function page(folder, html) {
  await mkdir(dest+folder,{recursive:true});
  await writeFile(dest+folder+'index.html',template(html));
}
// De verkoopsite staat per taal kant-en-klaar klaar: geen Nederlandse flits en vindbaar per taal.
const home = await read('web/index.html');
const privacy = await read('web/privacy.html');
for (const [lang, folder] of languagePages(LANGS)) {
  await mkdir(dest+folder,{recursive:true});
  await writeFile(dest+folder+'index.html',translatePage(template(home,lang),lang,folder,catalogs,LANGS,'',{ ld: [filmLd(lang)] }));
  await mkdir(dest+folder+'privacy',{recursive:true});
  await writeFile(dest+folder+'privacy/index.html',translatePage(template(privacy,lang),lang,folder,catalogs,LANGS,'privacy/'));
}
// Onderwerppagina's: per taal een eigen adres, met voorbeeld, uitleg, vragen en gestructureerde gegevens.
const topicPage = await read('web/topic.html');
const tribeGuide = dict => '<ul class="tribe-guide">' + MAP_TRIBES.map(tid =>
  '<li>' + villageIcon(tid, true) + esc(dict['tribe.' + tid]) + '</li>').join('') + '</ul>';
const TOOLS = {
  calc: '<section class="calc-band topic-tool"><div class="wrap calc-solo">{{part_calc_form}}</div></section>',
  mock: part => '<section class="wrap topic-tool" id="voorbeeld"><div class="topic-mock">{{part_' + part + '}}</div></section>'
};
for (const [lang, folder] of languagePages(LANGS)) {
  for (const id of TOPIC_ORDER) {
    const T = TOPICS[id], X = TOPIC_TEXT[id][lang], url = ORIGIN + topicHref(id, lang), dict = catalogs[lang];
    const faq = X.faq.map(f => ({ q: f.q, a: days(f.a) }));
    const ld = [
      { '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: dict['topic.home'], item: ORIGIN + homeOf(folder) },
        { '@type': 'ListItem', position: 2, name: T.short[lang], item: url }] },
      { '@type': 'FAQPage', '@id': url + '#faq', inLanguage: lang, mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      ...(T.calculator ? [{ '@type': 'WebApplication', '@id': url + '#tool', name: T.short[lang], url, applicationCategory: 'GameApplication',
        operatingSystem: 'Web', isAccessibleForFree: true, inLanguage: lang, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } }] : [])
    ];
    const ctx = {
      home: homeOf(folder), t_title: esc(X.title), t_description: esc(days(X.description)), t_short: esc(T.short[lang]),
      t_icon: '{{' + T.icon + '}}', t_h1: esc(X.h1), t_lead: esc(X.lead),
      t_demo: T.demo,
      t_tool: T.part === 'calc' ? TOOLS.calc : TOOLS.mock(T.part),
      t_sections: X.sections.map(x => '<h2>' + esc(x.h) + '</h2><p>' + esc(x.p) + '</p>' + (x.tribes ? tribeGuide(dict) : '')).join(''),
      t_points: X.points.map(p => '<li>{{Check}}<span>' + esc(p) + '</span></li>').join(''),
      t_faq: faq.map(f => '<details><summary><span>' + esc(f.q) + '</span> {{Plus}}</summary><p>' + esc(f.a) + '</p></details>').join(''),
      t_related: topicCards(lang, id)
    };
    const html = translatePage(template(topicPage, lang, ctx), lang, folder, catalogs, LANGS, T.slug,
      { title: X.title, description: days(X.description), ld });
    await mkdir(dest + folder + T.slug[lang], { recursive: true });
    await writeFile(dest + folder + T.slug[lang] + 'index.html', html);
  }
}
await writeFile(dest+'robots.txt', robotsTxt());
await writeFile(dest+'sitemap.xml', sitemapXml(LANGS, ['', ...TOPIC_ORDER.map(id => TOPICS[id].slug), 'privacy/']));
// Installeerbare app-gegevens: naam, kleuren en pictogrammen voor telefoons en zoekresultaten.
await writeFile(dest+'manifest.webmanifest', JSON.stringify({
  name: 'Allytact', short_name: 'Allytact', description: catalogs.en['site.description'].replace('{days}', plan.trialDays),
  start_url: '/', display: 'standalone', background_color: '#090f19', theme_color: '#090f19',
  icons: [192, 512].map(size => ({ src: '/assets/icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png' }))
}, null, 2));
// Het dashboard als app op het beginscherm. Op een iPhone werken pushmeldingen alleen zo.
await writeFile(dest+'app.webmanifest', JSON.stringify({
  id: '/app/', name: 'Allytact', short_name: 'Allytact', start_url: '/account/', scope: '/', display: 'standalone', background_color: '#090f19', theme_color: '#090f19',
  icons: [192, 512].map(size => ({ src: '/assets/icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png' }))
}, null, 2));
await copyFile('web/push-worker.js',dest+'push-worker.js');
await copyFile('web/site.css',dest+'site.css');
await copyFile('web/site.js',dest+'site.js');
await page('account/',await read('web/account.html'));
await copyFile('web/account.css',dest+'account.css');
const dashboard = (await read('public/index.html'))
  .replace('<title>Alliantiehoofdkwartier</title>','<title>Allytact</title>\n  <meta name="robots" content="noindex">')
  .replaceAll('vaandel.svg','/assets/crest.svg')
  .replace(/  <link rel="stylesheet".*\r?\n/g,'')
  .replace('</head>','  <link rel="stylesheet" href="/dashboard.css">\n  <link rel="manifest" href="/app.webmanifest">\n  <link rel="apple-touch-icon" href="/assets/icon-192.png">\n</head>');
for (const name of ['app','demo']) {
  await page(name+'/',dashboard.replace('src="app.js"','src="/'+name+'.js"'));
}
const styles = await Promise.all(['public/style','public/dashboard','public/discord','web/app'].map(f=>read(f+'.css')));
await writeFile(dest+'dashboard.css',styles.join('\n').replaceAll("url('burcht.svg')","url('/assets/citadel.webp')"));
await build({entryPoints:['web/account.js','web/app.js','web/demo.js','web/page.js'],bundle:true,plugins:[langPlugin(catalogs)],
  format:'esm',splitting:true,chunkNames:'assets/[hash]',minify:true,target:'es2022',outdir:dest,logLevel:'info'});

if (process.env.VERCEL_ENV==='production') {
  const {inspectProductionStripe}=await import('../cloud/check-stripe.mjs');
  for (const result of await inspectProductionStripe(process.env)) console.log('Stripe-check · '+result);
}
