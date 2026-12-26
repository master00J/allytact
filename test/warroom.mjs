// War Room, verdedigingsverdeler, persoonlijke opdrachten, zoeken en mobiele verdediging in de browser, in de demo.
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
  const page = await browser.newPage({ viewport: { width, height }, locale: 'nl-NL' });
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
const go = (page, hash) => page.evaluate(h => { location.hash = h; }, hash);
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

try {
  const page = await open('ida', 'oorlog');
  await step('de War Room bundelt aanvallen per dorp, met tekort, kaart, tijdlijn en opdrachten', async () => {
    const cards = page.locator('.war-target');
    assert.equal(await cards.count(), 2, 'twee aanvallen op hetzelfde dorp zijn één doel');
    assert.match(await cards.first().innerText(), /2 aanvallen · 4 golven[\s\S]*35\.150 tekort/);
    assert.equal(await page.locator('#map-war .ring.war').count(), 2);
    assert.ok(await page.locator('.lane .mk').count() >= 5);
    assert.match(await page.locator('.war-orders').innerText(), /Fenna[\s\S]*wacht op antwoord/);
    await cards.first().locator('.war-head').click();
    assert.equal(await page.locator('.war-target.on').count(), 1);
    if (shots) await page.screenshot({ path: shots + '/warroom.png', fullPage: true });
  });
  await step('volledig scherm verbergt het menu en Escape brengt het terug', async () => {
    await page.click('[data-act=focus-mode]');
    await page.waitForFunction(() => document.body.classList.contains('focus'));
    assert.equal(await page.locator('#rail').isVisible(), false);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.body.classList.contains('focus'));
    assert.equal(await page.locator('#rail').isVisible(), true);
  });
  let sent = 0;
  await step('de verdeler doet een voorstel, zoekt vervanging en verstuurt opdrachten', async () => {
    await page.click('.war-bar [data-act=plan-open]');
    await page.check('[name=asleep]');
    const rows = page.locator('.plan-row'), total = await rows.count();
    assert.ok(total >= 3, 'voorstel met ' + total + ' opdrachten');
    const button = page.locator('dialog[open] button[type=submit]');
    assert.equal(await button.innerText(), total + ' opdrachten versturen');
    const first = await rows.first().innerText();
    await rows.first().locator('input').uncheck();
    assert.equal(await button.innerText(), total - 1 + ' opdrachten versturen');
    await page.click('[data-act=plan-redo]');
    assert.ok(!(await rows.allInnerTexts()).includes(first), 'het uitgevinkte dorp doet niet meer mee');
    // Een andere keuze geeft meteen een nieuw voorstel.
    await page.selectOption('[name=keep]', '75');
    sent = await rows.count();
    if (shots) await page.screenshot({ path: shots + '/divider.png' });
    await button.click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.war-orders .report-row').count(), sent + 1);
  });
  await step('een lid aanvaardt een opdracht en die telt dan pas als hulp', async () => {
    await be(page, 'finn');
    await go(page, 'overzicht');
    const mine = page.locator('.orders-mine');
    await mine.waitFor();
    assert.match(await mine.innerText(), /Vallei/);
    await mine.locator('.order', { hasText: '300' }).locator('[data-act=order-yes]').click();
    await page.waitForFunction(() => location.hash === '#verdediging/dal');
    await page.locator('.call .tbl', { hasText: 'Fenna' }).waitFor();
    assert.equal(await page.locator('#tabs a[href="#oorlog"]').count(), 0, 'een diplomaat heeft geen War Room');
    await be(page, 'ida');
    await go(page, 'oorlog');
    assert.match(await page.locator('.war-orders').innerText(), /1 aanvaard/);
  });
  await step('een weigering met reden staat bovenaan bij de verdedigingsleider', async () => {
    // Alleen de vijf demorollen kunnen antwoorden.
    const roles = { Aurelia: 'lea', Maximus: 'max', Fenna: 'finn' }, waiting = await page.locator('.war-orders .report-row', { hasText: 'wacht op antwoord' }).locator('b').allInnerTexts();
    const name = waiting.find(n => roles[n]);
    assert.ok(name, 'open opdrachten voor ' + waiting.join(', '));
    await be(page, roles[name]);
    await go(page, 'overzicht');
    await page.locator('[data-act=order-no]').first().click();
    await page.fill('[name=reason]', 'Net zelf aangevallen');
    await page.locator('dialog[open] button[type=submit]').click();
    await page.locator('dialog[open]').waitFor({ state: 'detached' });
    await be(page, 'ida');
    await go(page, 'oorlog');
    assert.match(await page.locator('.war-orders .report-row').first().innerText(), /Net zelf aangevallen[\s\S]*kan niet/);
  });
  await step('alleen de leiding ziet de War Room, en zoeken vindt pagina’s en dorpen', async () => {
    for (const [actor, there] of [['lea', 1], ['max', 1], ['ida', 1], ['luna', 0]]) { await be(page, actor); assert.equal(await page.locator('#tabs a[href="#oorlog"]').count(), there, actor); }
    await go(page, 'overzicht');
    await page.keyboard.press('Control+k');
    await page.locator('dialog[open] input').first().fill('Veldzicht');
    await page.locator('#find-results', { hasText: 'Veldzicht' }).waitFor();
    await page.keyboard.press('Escape');
  });
  await page.close();
  await step('op mobiel opent een aanval meteen dat dorp, met de knop om hulp te sturen in beeld', async () => {
    const phone = await open('finn', 'verdediging/alarm', { width: 390, height: 844 });
    const help = phone.locator('[data-act=def-help]').first(), box = await help.boundingBox();
    assert.ok(box && box.y + box.height < 844, 'de knop staat op ' + box?.y);
    if (shots) await phone.screenshot({ path: shots + '/mobile-call.png' });
    await phone.close();
  });
  await step('de War Room past op elk scherm, in vijf talen', async () => {
    await Promise.all([['nl', 360], ['en', 768], ['de', 390], ['it', 1024], ['es', 1370]].map(async ([lang, width]) => {
      const p = await open('ida', 'oorlog', { width, lang });
      assert.ok(await fits(p), lang + ' op ' + width);
      await p.click('.war-bar [data-act=plan-open]');
      assert.ok(await fits(p), 'verdeler in ' + lang + ' op ' + width);
      assert.ok(!/\b(war|plan|ord)\.\w+/.test(await p.innerText('body')), 'ontbrekende tekst in ' + lang);
      await p.close();
    }));
  });
  assert.deepEqual(errors, []);
  console.log('War Room en verdeler: ' + steps + ' stappen in de browser geslaagd.');
} finally { await browser.close(); server.close(); }
