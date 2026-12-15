import { build } from 'esbuild';
import { mkdir, readFile, writeFile, cp, copyFile } from 'node:fs/promises';
import { icons } from 'lucide';
import { plan, price } from '../cloud/plan.mjs';
import { unitArtSVG, unitArtId, ART_TRIBES } from '../public/unit-art.js';
import { catalogs } from '../public/locales.js';
import { LANGS } from '../public/i18n.js';
import { languagePages, translatePage, langPlugin } from './i18n-build.mjs';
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
function template(html, lang='nl') {
  return html.replace(/{{(\w+)}}/g, (_, key) => {
    if (key === 'price') return price;
    if (key === 'days') return plan.trialDays;
    if (key === 'cents') return plan.cents;
    if (key === 'army') return army(lang);
    if (key === 'units') return unitsData(lang);
    if (key === 'cmdHulp') return helpCommand(lang);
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
for (const [lang, folder] of languagePages(LANGS)) {
  await mkdir(dest+folder,{recursive:true});
  await writeFile(dest+folder+'index.html',translatePage(template(home,lang),lang,folder,catalogs,LANGS));
}
await copyFile('web/site.css',dest+'site.css');
await copyFile('web/site.js',dest+'site.js');
await page('account/',await read('web/account.html'));
await page('privacy/',await read('web/privacy.html'));
await copyFile('web/account.css',dest+'account.css');
const dashboard = (await read('public/index.html'))
  .replace('<title>Alliantiehoofdkwartier</title>','<title>Allytact</title>\n  <meta name="robots" content="noindex">')
  .replaceAll('vaandel.svg','/assets/crest.svg')
  .replace(/  <link rel="stylesheet".*\r?\n/g,'')
  .replace('</head>','  <link rel="stylesheet" href="/dashboard.css">\n</head>');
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
