// Het venster Plakken uit Travian in een echte browser, in de demo. De herkenning zelf staat in paste.mjs; hier gaat
// het om wat iemand ziet, wat er bewaard wordt en welk venster er daarna opengaat.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';

const server = serve(createApi({env:{}}));
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
const L = '\u202d', E = '\u202c', M = '\u2212';
const at = (x,y) => { const n = v => (v<0?M:'')+L+Math.abs(v)+E; return `${L}(${n(x)}|${n(y)})${E}`; };
const wave = (title,left,extra='') => `Zwarte Toren\t${title}\n${at(18,-6)}\tKnuppelvechter\tSpeerman\nEenheden\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\t?\n${extra}Aankomst\tover ${left} uur\n`;
const own = `Troepen in dit dorp en bijbehorende oases (1)\nLugdunum\tEigen troepen\n${at(10,-10)}\tPhalanx\tZwaardvechter\tPadvinder\tToutatis donder\tDruïderuiter\tHaeduaan\tRam\tTrebuchet\tOnderleider\tKolonist\tHeld\nEenheden\t700\t0\t4\t0\t210\t0\t0\t0\t0\t0\t1\n`;
const ok = [];
try {
  const page = await browser.newPage({viewport:{width:1280,height:880}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(()=>localStorage.setItem('allytact.lang','nl'));
  const role = async (id,name) => {
    await page.selectOption('#demo-role',id);
    await page.waitForFunction(n=>document.querySelector('#me-name')?.textContent===n,name);
  };
  const out = () => page.innerText('#pa-out');
  const canSave = () => page.isVisible('#dlg-form button[type=submit]');
  const save = () => page.click('#dlg-form button[type=submit]');
  const closed = () => page.waitForSelector('#dlg',{state:'hidden'});
  const close = async () => { await page.keyboard.press('Escape');await closed(); };
  const paste = async text => { await page.click('#paste-btn');await page.fill('#pa-text',text); };
  const step = name => { assert.deepEqual(errors,[]);ok.push(name);console.log('  ok  '+name); };
  await page.goto(base+'/demo/#overzicht');
  await page.waitForSelector('#paste-btn:visible');
  await role('ida','Iduna');

  await paste('');
  assert.equal(await canSave(),false);
  assert.ok(await page.locator('#pa-out .paste-guide li').count()>=5,'zonder tekst staat er wat je kunt plakken');
  await page.fill('#pa-text','hallo iedereen');
  assert.match(await out(),/herken/i);
  assert.equal(await canSave(),false);
  await page.fill('#pa-text',`Vertrekkende troepen (1)\nLugdunum\tOverval op Zwarte Toren\n${at(10,-10)}\tPhalanx\nEenheden\t5\t0\nAankomst\tover 0:30:00 uur\n`);
  assert.equal(await canSave(),false,'alleen eigen bewegingen: niets te bewaren');
  await close();
  step('uitleg, onbekende tekst en alleen eigen bewegingen bieden niets aan om te bewaren');

  const rally = 'Inkomende troepen (3)\n'+wave('Aanval op Lugdunum','5:24:30')+wave('Aanval op Lugdunum','5:24:31')+wave('Overval op Lugdunum','7:00:00')+own;
  await paste(rally);
  assert.equal(await page.locator('#pa-out [name=part]').count(),2,'aanvallen en eigen troepen uit één kopie');
  assert.equal(await page.locator('#pa-list .report-row').count(),2);
  assert.match(await out(),/Lugdunum.*Zwarte Toren.*2 golven.*Nieuw/s);
  await save();
  await page.waitForSelector('#pa-text',{state:'detached'});
  await page.waitForSelector('#dlg-form textarea');
  assert.match(await page.inputValue('#dlg-form textarea'),/Eigen troepen/,'daarna staan de eigen troepen klaar');
  await page.waitForSelector('#import-result .note');
  assert.match(await page.innerText('#import-result'),/700 Phalanx/);
  await save();await closed();
  await page.evaluate(()=>{location.hash='verdediging';});
  await page.waitForFunction(()=>/Zwarte Toren|Raven/.test(document.querySelector('main').innerText));
  step('aanvallen worden oproepen en de eigen troepen volgen in dezelfde beweging');

  await paste(rally);
  assert.match(await out(),/Staat er al in/);
  assert.equal(await canSave(),false,'dezelfde kopie geeft geen dubbele oproepen');
  await page.fill('#pa-text','Inkomende troepen (3)\n'+wave('Aanval op Lugdunum','5:24:28')+wave('Aanval op Lugdunum','5:24:29')+wave('Aanval op Lugdunum','5:24:29'));
  assert.match(await out(),/Golven: 2 → 3/);
  await save();await closed();
  step('nog eens plakken vult alleen aan');

  await paste(`Farmlijst\nLugdunum\nDruppels\n${L}0/3${E} wordt overvallen\nStart (2)\nVerlaten oase ${at(12,-9)}\t0\t2.2\t11\nVerlaten oase ${at(13,-9)}\t0\t3.2\t11\nVerdwenen dorp\t70\t5.5\t5\nDoel toevoegen ${L}3/100${E}\n`);
  assert.match(await out(),/Druppels/);
  assert.match(await out(),/Verdwenen/);
  await save();await closed();
  await page.evaluate(()=>{location.hash='farmlijsten';});
  await page.locator('main option',{hasText:'Druppels'}).first().waitFor({state:'attached'});
  step('een farmlijst staat meteen bij je farmlijsten, met de doelen die ontbreken');

  await role('finn','Fenna');
  await paste('Marktplaats niveau 20\nHandelaren 12/20\nInkomende handelaren:\nIduna\tTransport van Lugdunum\nAankomst\tover 0:12:34 uur\nGrondstoffen\t500 | 0 | 250 | 2.000\n');
  assert.match(await out(),/Iduna/);
  assert.match(await page.innerText('#pa-need'),/Thebe/);
  await save();
  await page.waitForSelector('#pa-text',{state:'detached'});
  assert.ok(await page.isVisible('#dlg'),'het venster van de voorraad gaat verder');
  await close();
  step('inkomende handelaren gaan naar het gekozen verzoek');

  await paste('Speler: Raven\nNiveau: 30\nErvaring: 45.000');
  assert.match(await out(),/Raven.*30/s);
  await save();
  await page.waitForSelector('#pa-text',{state:'detached'});
  assert.ok((await page.locator('#dlg-form input').evaluateAll(a=>a.map(i=>i.value))).some(v=>v.replace(/\D/g,'')==='45000'));
  await close();
  step('een held komt in het heldenvenster');

  // Bij plakken geeft de browser ook de links mee. Twee dorpen heten hier hetzelfde; de link maakt het verschil.
  await role('ida','Iduna');
  await page.click('#paste-btn');
  await page.evaluate(()=>{
    const data = new DataTransfer();
    data.setData('text/plain','Inkomende troepen (1)\nNieuw dorp\tAanval op Lugdunum\nAankomst\tover 9:00:00 uur\n');
    data.setData('text/html','<a href="/karte.php?x=18&amp;y=-6">Nieuw dorp</a> <a href="/karte.php?x=10&amp;y=-10">Lugdunum</a>');
    document.querySelector('#pa-text').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  });
  assert.match(await page.inputValue('#pa-text'),/\(18\|-6\)/);
  assert.match(await out(),/Zwarte Toren|Raven/);
  await close();
  step('links in de geplakte opmaak wijzen het juiste dorp aan');
} catch (e) {
  if (process.env.SHOTS) for (const p of browser.contexts().flatMap(c=>c.pages())) await p.screenshot({path:process.env.SHOTS+'/pasting-fout.png'});
  throw e;
} finally {
  await browser.close();
  server.close();
}
console.log('Plakken uit Travian: '+ok.length+' stappen in de browser geslaagd.');
