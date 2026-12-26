// Vijandprofielen, eindspel, nachtwacht, noodoproepen en de instellingen voor pushmeldingen, in de browser en in de demo.
// Zonder database of netwerk. Schermafdrukken: ALLYTACT_SHOTS=map.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from '../web/serve.mjs';
import { createApi } from '../api/[action].js';

const shots = process.env.ALLYTACT_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const server = serve(createApi({ env: {} }));
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
let steps = 0;
const step = async (name, fn) => { await fn(); console.log('  ok  ' + name); steps++; };
const errors = [];
async function open(actor, hash, { width = 1370, height = 900, lang = 'nl' } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, locale: 'nl-NL', acceptDownloads: true });
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([l, a]) => { localStorage.setItem('allytact.lang', l); localStorage.setItem('allytact.demo.actor', JSON.stringify(a)); }, [lang, actor]);
  await page.goto(base + '/demo/#' + hash);
  await page.waitForSelector('#main .wrap');
  await be(page, actor);
  return page;
}
async function be(page, actor) {
  if (await page.locator('#demo-role').inputValue() !== actor) await page.selectOption('#demo-role', actor);
  await page.waitForFunction(a => document.querySelector('#demo-role')?.value === a, actor);
  await page.waitForTimeout(150);
}
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(100); };
const text = page => page.locator('#main').innerText();
const save = page => page.locator('#dlg-form button[type=submit]').click();
const closed = page => page.waitForFunction(() => !document.querySelector('#dlg').open);
const said = (page, words) => page.locator('.toast', { hasText: words }).first().waitFor();
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });

try {
  const page = await open('ida', 'aanvallen/vijanden');
  await step('de vijandenlijst zoekt en het profiel zegt wat zeker is', async () => {
    await page.locator('#foe-q').fill('raven'); await page.locator('#foe-q').press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('.foe-list tbody tr').length === 1);
    await page.locator('.foe-list tbody a').first().click();
    await page.locator('.foe-page').waitFor();
    const profile = await text(page);
    assert.match(profile, /Raven/); assert.match(profile, /Bevestigd/i); assert.match(profile, /Schatting|geschat/i);
    await shot(page, 'vijand');
  });
  await step('zoeken met Ctrl+K vindt het profiel van een vijand', async () => {
    await go(page, 'overzicht'); await page.keyboard.press('Control+k');
    await page.locator('#find-q').fill('raven');
    await page.locator('.find-row button[data-key^="foe:"]').first().click();
    await page.locator('.foe-page').waitFor();
    assert.match(page.url(), /#aanvallen\/vijanden\/[un]/);
  });
  await step('de simulatie rekent door wat gemiste leveringen kosten', async () => {
    await go(page, 'eindspel'); await page.locator('.eg-sim').waitFor();
    const short = async () => Number((await page.locator('.eg-sim .calc').innerText()).match(/er ([\d.]+) graan te weinig/)?.[1].replaceAll('.', '') || 0), before = await short();
    await page.selectOption('#eg-miss', '2');
    await page.waitForFunction(() => /leveringen? niet aan/.test(document.querySelector('.eg-sim .calc').innerText));
    assert.ok(await short() > before, 'meer gemist is meer tekort');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'eg-miss', 'het veld houdt de focus');
    await page.selectOption('#eg-miss', '0');
    const plot = await page.locator('[data-eg-plot]').boundingBox();
    await page.mouse.move(plot.x + plot.width / 2, plot.y + 40);
    assert.match(await page.locator('.eg-cross').innerText(), /[\d.]+\s+(vandaag|morgen|[a-z]{2} \d)/);
  });
  await step('niveau bijwerken en een rooster klaarzetten', async () => {
    await page.click('[data-act=eg-level]'); await page.fill('#f-level', '41'); await save(page); await closed(page);
    assert.match(await page.locator('.eg-level').innerText(), /Niveau 41/);
    await page.click('[data-act=eg-rotate]');
    assert.ok(Number(await page.inputValue('#f-need')) > 0, 'het tekort staat al ingevuld');
    const n = await page.locator('#f-plan tbody tr').count(); assert.equal(n, 4);
    await shot(page, 'rooster'); await save(page); await said(page, '4 routes klaargezet');
    await closed(page); assert.ok(await page.locator('.hours.stack i.plan').count() >= 4);
  });
  await step('een lid zegt vaste verdediging toe en meldt dat ze er is', async () => {
    await be(page, 'luna'); await go(page, 'eindspel/wonder/wonder');
    assert.equal(await page.locator('[data-act=eg-rotate],[data-act=eg-level]').count(), 0, 'een lid beheert het dorp niet');
    await page.click('[data-act=eg-guard]');
    await page.locator('.unit-fields input').nth(1).fill('500');
    assert.match(await page.locator('#f-calc').innerText(), /500 troepen eten 500 graan per uur/);
    await save(page); await closed(page);
    const mine = page.locator('tr.mine', { has: page.locator('td.r', { hasText: /^500/ }) }); assert.match(await mine.innerText(), /toegezegd/);
    await mine.locator('[data-act=eg-here]').click();
    await page.waitForFunction(() => /ter plaatse/.test(document.querySelector('tr.mine')?.innerText || ''));
    assert.match(await text(page), /Nu ter plaatse: 6\.500 troepen/);
  });
  await step('de leiding verdeelt taken, ook in de coalitie', async () => {
    await be(page, 'lea'); await go(page, 'eindspel/taken');
    await page.locator('[data-act=eg-job][data-area=artefacten]').click();
    await page.fill('#f-title', 'Artefacten ophalen'); await page.selectOption('#f-member', 'max'); await save(page); await closed(page);
    assert.match(await page.locator('.eg-jobs').first().innerText(), /Artefacten ophalen\s+Maximus/);
    await page.locator('[data-act=coal-job]:not([data-id])').click();
    await page.fill('#f-title', 'Bouwrollen verzamelen'); await page.selectOption('#f-area', 'bouw'); await page.fill('#f-who', 'Aurelia'); await save(page);
    await page.locator('.eg-jobs li', { hasText: 'Bouwrollen verzamelen' }).waitFor(); await closed(page);
    await be(page, 'luna'); await go(page, 'eindspel/taken');
    assert.match(await text(page), /Bouwrollen verzamelen/);
    assert.equal(await page.locator('#main [data-act=eg-job],#main [data-act=coal-job],#main [data-act=eg-job-del]').count(), 0);
  });
  await step('wie het artefact ophaalt vinkt de stappen af en rondt de overdracht af', async () => {
    assert.match(await page.locator('.wtabs').first().innerText(), /Overdrachten\s*1/);
    await go(page, 'eindspel/overdrachten');
    for (const k of ['home', 'hero', 'time']) { await page.locator(`[data-k=${k}]`).check(); await page.waitForFunction(x => document.querySelector(`[data-k=${x}]`)?.checked && !document.querySelector('.saving'), k); }
    await page.locator('.tag', { hasText: 'alles klaar' }).waitFor();
    await page.click('[data-act=eg-hand-done]'); await said(page, 'Overdracht afgerond');
    assert.match(await text(page), /Geen overdracht gepland[\s\S]*Eerdere overdrachten \(1\)/);
    await be(page, 'max'); await go(page, 'eindspel/overdrachten'); await page.click('[data-act=eg-hand]');
    assert.equal(await page.inputValue('#f-give'), await page.evaluate(() => /Sikkel/.test(document.querySelector('#f-art').selectedOptions[0].text) ? 'Torin' : 'Natars'), 'de huidige eigenaar komt uit de artefactplanner');
    await page.keyboard.press('Escape'); await closed(page);
  });
  await step('een evaluatie gaat als concept naar het prikbord', async () => {
    await go(page, 'eindspel/evaluaties');
    assert.match(await text(page), /Avondstorm[\s\S]*Gelukt[\s\S]*13 van 14 golven verstuurd/);
    await page.click('[data-act=eg-post]');
    assert.equal(await page.inputValue('#dlg-form [name=title]'), 'Evaluatie: Avondstorm');
    assert.match(await page.inputValue('#dlg-form [name=body]'), /Alle katapulten landden/);
    await page.keyboard.press('Escape'); await closed(page);
  });
  await step('het archief legt alles vast zonder geheime operaties en kan als bestand mee', async () => {
    await be(page, 'lea'); await go(page, 'eindspel/archief');
    await page.click('[data-act=eg-arch]'); await page.fill('#dlg-form [name=note]', 'Mooi seizoen.'); await save(page); await said(page, 'Het archief is vastgelegd');
    await closed(page); await page.locator('#main a[href*="eindspel/archief/"]').first().click();
    await page.locator('.eg-arch').waitFor();
    const all = await text(page); assert.match(all, /Mooi seizoen\.[\s\S]*Alle leden[\s\S]*Avondstorm/); assert.ok(!all.includes('Nachtval'));
    await shot(page, 'archief');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=eg-arch-file]')]);
    assert.match(file.suggestedFilename(), /^allytact-.*\.html$/);
    const own = await browser.newPage(); await own.goto('file://' + (await file.path()).replaceAll('\\', '/')).catch(() => {});
    const { readFile } = await import('node:fs/promises'), html = await readFile(await file.path(), 'utf8');
    assert.match(html, /Mooi seizoen/); assert.ok(!/<script|https?:\/\/(?!www\.allytact)/i.test(html), 'het bestand laadt niets van buiten'); await own.close();
    await be(page, 'luna'); await go(page, 'eindspel/archief'); assert.equal(await page.locator('[data-act=eg-arch],[data-act=eg-arch-del]').count(), 0);
  });
  await step('diensten maken, je opgeven en weer afmelden', async () => {
    await be(page, 'max'); await go(page, 'leden/nachtwacht');
    await page.click('[data-act=eg-shift]'); await page.selectOption('#f-nights', '2');
    const n = Number((await page.locator('#f-calc').innerText()).match(/maakt (\d+) dienst/)[1]); assert.ok(n >= 4 && n <= 6, n + ' diensten');
    await save(page); await said(page, `${n} diensten gemaakt`); await closed(page);
    await be(page, 'luna'); await go(page, 'leden/nachtwacht');
    const mine = () => page.locator('.eg-night .tag.ally').count(), had = await mine();
    await page.locator('[data-act=eg-on]').last().click(); await page.waitForFunction(k => document.querySelectorAll('.eg-night .tag.ally').length === k, had + 1);
    await page.locator('.eg-night .row [data-act=eg-off]').last().click(); await page.waitForFunction(k => document.querySelectorAll('.eg-night .tag.ally').length === k, had);
    const heads = await page.locator('.eg-night h3').allTextContents(); assert.equal(new Set(heads).size, heads.length, 'elke dag staat er één keer');
    await shot(page, 'nachtwacht');
  });
  await step('een noodoproep staat bij iedereen bovenaan tot iemand hem afsluit', async () => {
    await go(page, 'verdediging'); await page.click('[data-act=eg-alarm]'); await page.fill('#f-text', '8 golven op het wonder, eerste landing 03:12'); await save(page); await closed(page);
    await page.locator('.eg-alarm.open').waitFor(); assert.equal(await page.locator('[data-act=eg-alarm-take]').count(), 0, 'de melder pakt hem niet zelf op');
    await be(page, 'ida');
    for (const view of ['overzicht', 'oorlog', 'verdediging']) { await go(page, view); assert.match(await page.locator('.eg-alarm').innerText(), /Noodoproep van Luna[\s\S]*8 golven/, view); }
    await page.click('[data-act=eg-alarm-take]'); await page.locator('.eg-alarm.opgepakt').waitFor(); assert.match(await page.locator('.eg-alarm').innerText(), /Iduna is ermee bezig/);
    await page.click('[data-act=eg-alarm-close]'); await page.waitForFunction(() => !document.querySelector('.eg-alarm'));
  });
  await step('de keuzes voor pushmeldingen staan bij de meldingen, in de demo alleen om te bekijken', async () => {
    await page.click('#me-btn'); await page.locator('#menu button', { hasText: 'Meldingen' }).click();
    await page.locator('.push-kinds').waitFor();
    const kinds = await page.locator('.push-kinds').innerText(); assert.match(kinds, /Noodoproepen, en het begin van je nachtwacht/);
    assert.ok(await page.locator('#dlg-form [name=push]').isDisabled()); await shot(page, 'push');
    await page.keyboard.press('Escape'); await closed(page);
  });
  const VIEWS = ['aanvallen/vijanden', 'eindspel', 'eindspel/taken', 'eindspel/overdrachten', 'eindspel/evaluaties', 'eindspel/archief', 'leden/nachtwacht'];
  await step('op een telefoon past alles, in vijf talen', async () => {
    await Promise.all(['nl', 'en', 'de', 'it', 'es'].map(async lang => {
      const phone = await open('lea', VIEWS[0], { width: 390, height: 844, lang });
      for (const view of VIEWS) {
        await go(phone, view); await phone.waitForTimeout(150);
        assert.ok(await fits(phone), lang + ' ' + view + ' is te breed');
        assert.ok(!/\b(eg|foe|push|wr)\.[a-zA-Z]/.test(await text(phone)), lang + ' ' + view + ': ontbrekende tekst');
        if (lang === 'de') await shot(phone, 'mobiel-' + view.replace('/', '-'));
      }
      await phone.close();
    }));
  });
  assert.deepEqual(errors, []);
  console.log(`\n${steps} controles geslaagd`);
} finally { await browser.close(); server.close(); }
