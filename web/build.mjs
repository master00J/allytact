import { build } from 'esbuild';
import { mkdir, readFile, writeFile, cp, copyFile } from 'node:fs/promises';
import { icons } from 'lucide';
import { plan, price } from '../cloud/plan.mjs';

const read = file => readFile(file, 'utf8');
const dest = 'dist/';
await mkdir(dest, {recursive:true});
await cp('web/assets', dest+'assets', {recursive:true});
for (const [family, file, name] of [
  ['inter','latin-wght','inter'], ['source-serif-4','latin-standard','serif']
]) {
  const dir = 'node_modules/@fontsource-variable/'+family;
  await copyFile(dir+'/files/'+family+'-'+file+'-normal.woff2', dest+'assets/'+name+'.woff2');
  await copyFile(dir+'/LICENSE', dest+'assets/'+name+'-license.txt');
}
await copyFile('node_modules/lucide/LICENSE',dest+'assets/lucide-license.txt');

function template(html) {
  return html.replace(/{{(\w+)}}/g, (_, key) => {
    if (key === 'price') return price;
    if (key === 'days') return plan.trialDays;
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
await page('', await read('web/index.html'));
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
const styles = await Promise.all(['public/style','public/dashboard','web/app'].map(f=>read(f+'.css')));
await writeFile(dest+'dashboard.css',styles.join('\n').replaceAll("url('burcht.svg')","url('/assets/citadel.webp')"));
await build({entryPoints:['web/account.js','web/app.js','web/demo.js'],bundle:true,
  format:'esm',splitting:true,chunkNames:'assets/[hash]',minify:true,target:'es2022',outdir:dest,logLevel:'info'});

if (process.env.VERCEL_ENV==='production') {
  const {inspectProductionStripe}=await import('../cloud/check-stripe.mjs');
  for (const result of await inspectProductionStripe(process.env)) console.log('Stripe-check · '+result);
}
